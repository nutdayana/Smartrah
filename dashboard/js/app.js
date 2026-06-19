/**
 * SmartRash - Monitoreo de llenado vía MQTT
 * Conexión a broker MQTT vía WebSockets para recibir datos del sensor ultrasónico
 */

document.addEventListener('DOMContentLoaded', () => {
    // --- ESTADO DE LA APLICACIÓN ---
    const CANECA_HEIGHT = 17; // Altura interna de la caneca en cm (igual que firmware)

    const state = {
        fillPercentage: 35.0,
        lastDistance: 0,
        isConnected: false,
        shownAlerts: new Set(),
        mqttConfig: {
            host: 'broker.hivemq.com',
            port: 8000,
            topicNivel: 'caneca/esp32/distancia',
            topicLlena: 'caneca/esp32/llena'
        },
        historyData: {
            labels: [],
            fill: []
        }
    };

    let mqttClient = null;

    // --- ELEMENTOS DEL DOM ---
    const statusBadge = document.getElementById('statusBadge');
    const alertContainer = document.getElementById('alertContainer');
    
    // Configuración MQTT
    const mqttHostInput = document.getElementById('mqttHost');
    const mqttPortInput = document.getElementById('mqttPort');
    const topicNivelInput = document.getElementById('topicNivel');
    const topicLlenaInput = document.getElementById('topicLlena');
    const btnConnectMqtt = document.getElementById('btnConnectMqtt');

    const canecaFill = document.getElementById('canecaFill');
    const fillText = document.getElementById('fillText');
    const fillStatusLabel = document.getElementById('fillStatusLabel');

    const popupOverlay = document.getElementById('popupOverlay');
    const popupIcon = document.getElementById('popupIcon');
    const popupMessage = document.getElementById('popupMessage');
    const popupCloseBtn = document.getElementById('popupCloseBtn');

    // --- CARGAR PREFERENCIAS DE LOCAL STORAGE ---
    const savedConfig = localStorage.getItem('caneca_mqtt_config');
    if (savedConfig) {
        try {
            const parsed = JSON.parse(savedConfig);
            state.mqttConfig = { ...state.mqttConfig, ...parsed };
            mqttHostInput.value = state.mqttConfig.host;
            mqttPortInput.value = state.mqttConfig.port;
            topicNivelInput.value = state.mqttConfig.topicNivel;
            topicLlenaInput.value = state.mqttConfig.topicLlena;
        } catch (e) {
            console.error("Error al parsear configuración guardada.");
        }
    }

    // --- CONFIGURACIÓN DE CHART.JS ---
    const ctx = document.getElementById('historyChart').getContext('2d');
    
    const fillGradient = ctx.createLinearGradient(0, 0, 0, 200);
    fillGradient.addColorStop(0, 'rgba(6, 182, 212, 0.4)');
    fillGradient.addColorStop(1, 'rgba(6, 182, 212, 0.0)');

    const historyChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: state.historyData.labels,
            datasets: [
                {
                    label: 'Nivel de Llenado (%)',
                    data: state.historyData.fill,
                    borderColor: '#06b6d4',
                    borderWidth: 2.5,
                    backgroundColor: fillGradient,
                    fill: true,
                    tension: 0.4,
                    pointRadius: 2,
                    pointHoverRadius: 5
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: 'rgba(15, 23, 42, 0.95)',
                    titleColor: '#ffffff',
                    bodyColor: '#e2e8f0',
                    borderColor: 'rgba(255,255,255,0.08)',
                    borderWidth: 1,
                    padding: 10,
                    cornerRadius: 8,
                    callbacks: {
                        label: function(context) {
                            return `Llenado: ${context.parsed.y.toFixed(1)}%`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: { color: 'rgba(255, 255, 255, 0.02)' },
                    ticks: { color: '#64748b', font: { family: 'Outfit', size: 11 } }
                },
                y: {
                    min: 0,
                    max: 100,
                    grid: { color: 'rgba(255, 255, 255, 0.05)' },
                    ticks: {
                        color: '#06b6d4',
                        font: { family: 'Outfit', size: 11 },
                        callback: function(value) { return value + '%'; }
                    }
                }
            }
        }
    });

    // --- POPUP (UNA SOLA VEZ POR ALERTA) ---
    function showPopup(id, message, type = 'danger') {
        if (state.shownAlerts.has(id)) return;
        state.shownAlerts.add(id);

        popupIcon.className = `popup-icon ${type}`;
        popupIcon.innerHTML = type === 'danger'
            ? '<i class="bi bi-exclamation-triangle-fill"></i>'
            : '<i class="bi bi-exclamation-circle-fill"></i>';
        popupMessage.innerText = message;
        popupOverlay.classList.remove('hidden');
        popupCloseBtn.focus();
    }

    function dismissPopup() {
        popupOverlay.classList.add('hidden');
    }

    popupCloseBtn.addEventListener('click', dismissPopup);
    popupOverlay.addEventListener('click', (e) => {
        if (e.target === popupOverlay) dismissPopup();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !popupOverlay.classList.contains('hidden')) dismissPopup();
    });

    // --- ALERTAS INLINE (solo para info/success transitorios) ---
    function showAlert(message, type = 'info') {
        const alertDiv = document.createElement('div');
        alertDiv.className = `alert alert-${type} d-flex align-items-center justify-content-between p-3 border-0 fade show`;
        alertDiv.role = 'alert';

        let icon = 'bi-info-circle-fill';
        if (type === 'success') icon = 'bi-check-circle-fill';
        if (type === 'danger') icon = 'bi-exclamation-triangle-fill';

        alertDiv.innerHTML = `
            <div class="d-flex align-items-center gap-2">
                <i class="bi ${icon} fs-5 text-${type}"></i>
                <span class="text-white small">${message}</span>
            </div>
            <button type="button" class="btn-close btn-close-white btn-sm" data-bs-dismiss="alert" aria-label="Close"></button>
        `;

        alertContainer.appendChild(alertDiv);
        
        setTimeout(() => {
            alertDiv.classList.remove('show');
            setTimeout(() => alertDiv.remove(), 300);
        }, 5000);
    }

    // --- ACTUALIZACIÓN DINÁMICA DE LA INTERFAZ ---
    function updateUI() {
        canecaFill.style.height = `${state.fillPercentage}%`;
        fillText.innerText = `${state.fillPercentage.toFixed(1)}%`;
        
        let colorStatus = '#10b981';
        if (state.fillPercentage < 40) {
            fillStatusLabel.innerText = "Espacio Suficiente";
            fillStatusLabel.style.color = '#10b981';
            colorStatus = '#10b981';
            state.shownAlerts.delete('nivel_alto');
        } else if (state.fillPercentage < 85) {
            fillStatusLabel.innerText = "Media Capacidad";
            fillStatusLabel.style.color = '#f59e0b';
            colorStatus = '#f59e0b';
            state.shownAlerts.delete('nivel_alto');
        } else {
            fillStatusLabel.innerText = "¡CANECA LLENA!";
            fillStatusLabel.style.color = '#ef4444';
            colorStatus = '#ef4444';
            showPopup('nivel_alto', '¡La caneca está al 85% o más! Favor vaciarla pronto.', 'warning');
        }
        document.documentElement.style.setProperty('--color-empty', colorStatus);

        // 2. Estado de la Conexión (Badge Superior)
        if (state.isConnected) {
            statusBadge.className = "status-badge status-connected";
            statusBadge.querySelector('.status-text').innerText = "Conectado a MQTT";
        } else {
            statusBadge.className = "status-badge status-disconnected";
            statusBadge.querySelector('.status-text').innerText = "Desconectado";
        }
    }

    // --- GRÁFICO HISTÓRICO ---
    function addChartData(val) {
        const now = new Date();
        const label = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`;
        
        state.historyData.labels.push(label);
        state.historyData.fill.push(val);

        if (state.historyData.labels.length > 60) {
            state.historyData.labels.shift();
            state.historyData.fill.shift();
        }

        historyChart.update('none');
    }

    // --- CONEXIÓN CLIENTE MQTT ---
    function connectToMqtt() {
        // Desconectar cliente previo si existe
        if (mqttClient) {
            try {
                mqttClient.end();
            } catch (e) {}
            mqttClient = null;
        }

        const host = state.mqttConfig.host;
        const port = parseInt(state.mqttConfig.port);
        
        // Construir la URL del protocolo WebSockets.
        // broker.hivemq.com expone WebSockets sin SSL en ws://broker.hivemq.com:8000/mqtt
        // o con SSL en wss://broker.hivemq.com:8033/mqtt (o puerto 443 en algunos subdominios)
        const scheme = (port === 443 || port === 8033) ? 'wss' : 'ws';
        const wsUrl = `${scheme}://${host}:${port}/mqtt`;

        showAlert(`Conectando al Broker MQTT: ${wsUrl}...`, 'info');

        const options = {
            clientId: 'caneca_web_' + Math.random().toString(16).substr(2, 6),
            clean: true,
            connectTimeout: 5000,
            reconnectPeriod: 3000
        };

        try {
            mqttClient = mqtt.connect(wsUrl, options);

            mqttClient.on('connect', () => {
                state.isConnected = true;
                
                showAlert('¡Conexión establecida con el Broker MQTT!', 'success');
                
                mqttClient.subscribe(state.mqttConfig.topicNivel);
                mqttClient.subscribe(state.mqttConfig.topicLlena);
                
                updateUI();
            });

            mqttClient.on('message', (topic, payload) => {
                const message = payload.toString().trim();
                console.log(`Mensaje recibido en ${topic}: ${message}`);

                if (topic === state.mqttConfig.topicNivel) {
                    const distancia = parseInt(message);
                    if (!isNaN(distancia) && distancia >= 0) {
                        state.lastDistance = distancia;
                        const pct = Math.max(0, Math.min(100, ((CANECA_HEIGHT - distancia) * 100) / CANECA_HEIGHT));
                        state.fillPercentage = pct;
                        updateUI();
                        addChartData(pct);
                    }
                } else if (topic === state.mqttConfig.topicLlena) {
                    if (message === 'LLENA') {
                        showPopup('llena', '¡La caneca está LLENA! Favor vaciarla.', 'danger');
                    } else if (message === 'ERROR_SENSOR') {
                        showPopup('error_sensor', 'Error en el sensor ultrasónico del ESP32.', 'warning');
                    } else if (message === 'NO_LLENA') {
                        state.shownAlerts.delete('llena');
                    }
                }
            });

            mqttClient.on('close', () => {
                if (state.isConnected) {
                    state.isConnected = false;
                    showAlert("Conexión con el Broker MQTT perdida.", "warning");
                    updateUI();
                }
            });

            mqttClient.on('error', (err) => {
                console.error("Error MQTT Client:", err);
                state.isConnected = false;
                showAlert("Error al conectar al servidor MQTT. Verifica el Host/Puerto o el estado del Broker.", "danger");
                updateUI();
            });

        } catch (error) {
            console.error("Error de inicialización de conexión:", error);
            state.isConnected = false;
            showAlert("Error de configuración de conexión MQTT.", "danger");
            updateUI();
        }
    }

    // --- EVENTOS DEL PANEL MQTT ---
    btnConnectMqtt.addEventListener('click', () => {
        state.mqttConfig.host = mqttHostInput.value.trim();
        state.mqttConfig.port = parseInt(mqttPortInput.value.trim());
        state.mqttConfig.topicNivel = topicNivelInput.value.trim();
        state.mqttConfig.topicLlena = topicLlenaInput.value.trim();

        localStorage.setItem('caneca_mqtt_config', JSON.stringify(state.mqttConfig));
        connectToMqtt();
    });

    // --- INICIALIZACIÓN ---
    updateUI();
    
    // Generar datos históricos iniciales
    for (let i = 10; i >= 0; i--) {
        const initTime = new Date(Date.now() - i * 5000);
        const timeStr = `${initTime.getHours().toString().padStart(2, '0')}:${initTime.getMinutes().toString().padStart(2, '0')}:${initTime.getSeconds().toString().padStart(2, '0')}`;
        state.historyData.labels.push(timeStr);
        state.historyData.fill.push(state.fillPercentage);
    }
    historyChart.update();
});
