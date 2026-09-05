# Smartrah — Caneca de Basura Inteligente

<div align="center">

![Smartrah](assets/img/caneca-1.jpeg)

**Monitoreo del nivel de llenado en tiempo real con ESP32 y sensor ultrasónico**

</div>

## Integrantes

- Nicole Payares
- Nicoll Blanco

## Descripción del proyecto

Smartrah es una caneca de basura inteligente diseñada para monitorear el nivel de llenado en tiempo real. El sistema utiliza un sensor ultrasónico conectado a un ESP32 para medir la distancia entre la parte superior de la caneca y los residuos depositados. Con esta información se calcula el porcentaje de ocupación y se muestra en una interfaz gráfica desarrollada para el monitoreo del sistema.

Además, cuando el nivel de llenado supera el 80%, la aplicación genera una alerta indicando que la caneca debe ser vaciada para evitar desbordamientos y mejorar la gestión de residuos.

## Problema identificado

En muchos espacios educativos, empresariales y domésticos, las canecas de basura son revisadas manualmente para determinar si necesitan ser vaciadas. Este proceso puede generar retrasos en la recolección, acumulación excesiva de residuos y una gestión ineficiente de los recursos encargados de la limpieza.

La falta de monitoreo en tiempo real dificulta conocer el estado de llenado de las canecas, lo que puede ocasionar desbordamientos y afectar la higiene de los espacios.

## Objetivo general

Diseñar e implementar una caneca inteligente capaz de monitorear su nivel de llenado mediante sensores y mostrar la información en una interfaz gráfica en tiempo real.

## Objetivos específicos

- Implementar un sensor ultrasónico para medir la distancia entre la tapa y los residuos.
- Programar el ESP32 para procesar los datos obtenidos por el sensor.
- Calcular el porcentaje de ocupación de la caneca a partir de las mediciones realizadas.
- Desarrollar una interfaz gráfica para visualizar el estado de llenado.
- Generar alertas automáticas cuando el nivel de ocupación supere el 80%.

## Componentes utilizados

| Componente            | Cantidad | Función                                        |
| --------------------- | -------- | ---------------------------------------------- |
| ESP32                 | 1        | Controlador principal                          |
| Sensor ultrasónico    | 1        | Medición del nivel de llenado                  |
| Resistencias          | Varias   | Protección y acondicionamiento de señales      |
| Cables macho y hembra | Varios   | Conexiones eléctricas                          |
| Caneca diseñada en 3D | 1        | Estructura física del prototipo                |

## Arquitectura del sistema

```
Sensor ultrasónico → ESP32 → Aplicación gráfica

ESP32 → Procesamiento de datos → Cálculo de porcentaje → Alertas de llenado
```

## Funcionamiento

1. El sensor ultrasónico mide continuamente la distancia hasta la superficie de los residuos.
2. El ESP32 recibe la información y calcula el porcentaje de ocupación de la caneca.
3. Los datos son enviados a la interfaz gráfica mediante MQTT.
4. La interfaz muestra el porcentaje de llenado en tiempo real.
5. Cuando el nivel supera el 80%, se genera una alerta indicando que la caneca debe ser vaciada.

## Capturas del proyecto

<div align="center">

<table>
<tr>
  <td><img src="assets/img/caneca-1.jpeg" alt="Vista del prototipo 1" width="320"></td>
  <td><img src="assets/img/caneca-2.jpeg" alt="Vista del prototipo 2" width="320"></td>
  <td><img src="assets/img/caneca-3.jpeg" alt="Vista del prototipo 3" width="320"></td>
</tr>
<tr>
  <td align="center">Vista del prototipo 1</td>
  <td align="center">Vista del prototipo 2</td>
  <td align="center">Vista del prototipo 3</td>
</tr>
<tr>
  <td><img src="assets/img/caneca-4.jpeg" alt="Vista del prototipo 4" width="320"></td>
  <td><img src="assets/img/caneca-5.jpeg" alt="Vista del prototipo 5" width="320"></td>
  <td><img src="assets/img/caneca-6.jpeg" alt="Vista del prototipo 6" width="320"></td>
</tr>
<tr>
  <td align="center">Vista del prototipo 4</td>
  <td align="center">Vista del prototipo 5</td>
  <td align="center">Vista del prototipo 6</td>
</tr>
<tr>
  <td colspan="3"><img src="assets/img/caneca-7.jpeg" alt="Vista del prototipo 7" width="320"></td>
</tr>
<tr>
  <td colspan="3" align="center">Vista del prototipo 7</td>
</tr>
</table>

### Demo en video

<video src="assets/video/demo-caneca.mp4" controls width="480"></video>

</div>

## Estructura del repositorio

```
Smartrah/
├── assets/
│   ├── img/                    # Capturas del proyecto
│   └── video/                  # Video de demostración
├── firmware/
│   ├── caneca.ino              # Código principal del ESP32 (Arduino)
│   ├── config.h                # Credenciales WiFi (no se sube a git)
│   └── config.example.h        # Plantilla de configuración
├── web/                        # Interfaz gráfica de monitoreo
│   ├── index.html
│   ├── css/style.css
│   └── js/app.js
└── README.md
```

## Cómo usar el proyecto

### 1. Cargar el firmware en el ESP32

1. Clona el repositorio y copia `firmware/config.example.h` como `firmware/config.h`.
2. Edita `firmware/config.h` e ingresa el nombre (`SSID_`) y la contraseña (`PASSWORD_`) de tu red WiFi.
3. Abre `firmware/caneca.ino` con el IDE de Arduino.
4. Instala las librerías [PubSubClient](https://github.com/knolleary/pubsubclient) y [WiFi.h](https://github.com/espressif/arduino-esp32).
5. Conecta el sensor ultrasónico: `TRIG` en el GPIO 25 y `ECHO` en el GPIO 33.
6. Selecciona la placa ESP32, sube el programa y abre el monitor serial (115200 baudios).

El ESP32 publica en el broker MQTT (`broker.hivemq.com`) en los tópicos `caneca/esp32/distancia` y `caneca/esp32/llena`.

### 2. Abrir el dashboard web

1. Abre `web/index.html` en un navegador.
2. Verifica que los parámetros MQTT coincidan con los del firmware (host `broker.hivemq.com`, puerto WebSocket `8000`).
3. Pulsa **Conectar al Broker** para ver el nivel de llenado en tiempo real y el histórico.

## Alertas de llenado

Cuando el nivel de ocupación supera el **80%**, el sistema cambia el estado a `LLENA` y la interfaz muestra una alerta indicando que la caneca debe ser vaciada.

## Estado actual del proyecto

Proyecto funcional y en fase de validación mediante pruebas de llenado y monitoreo en tiempo real.

## Mejoras futuras

- Incorporar notificaciones remotas mediante una aplicación móvil.
- Registrar históricos de llenado en una base de datos.
- Integrar múltiples canecas en una misma plataforma de monitoreo.
- Implementar alimentación autónoma mediante energía solar.

## Conclusiones

El proyecto permitió aplicar conocimientos de electrónica, programación e Internet de las Cosas para desarrollar una solución orientada a la gestión inteligente de residuos. Se comprobó que es posible monitorear el nivel de llenado de una caneca en tiempo real y generar alertas automáticas que faciliten su administración.