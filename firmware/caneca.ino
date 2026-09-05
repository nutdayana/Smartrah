#include <WiFi.h>
#include <PubSubClient.h>
#include "config.h"

// =======================
// WIFI
// =======================
const char* ssid = SSID_;
const char* password = PASSWORD_;

// =======================
// MQTT
// =======================
const char* mqtt_server = "broker.hivemq.com";
const int mqtt_port = 1883;

const char* client_id = "esp32_caneca_inteligente_001";

// SOLO 2 TOPICOS
const char* topic_caneca_llena = "caneca/esp32/llena";
const char* topic_caneca_distancia = "caneca/esp32/distancia";

// =======================
// PINES
// =======================
#define LED_ESP32 2

// Pines como el codigo que ya te funciono
#define PIN_TRIG 25
#define PIN_ECHO 33

// =======================
// OBJETOS
// =======================
WiFiClient espClient;
PubSubClient client(espClient);

// =======================
// VARIABLES
// =======================
long duracion = 0;
long distancia = 0;

int alturaTotal = 17;       // Altura interna de la caneca en cm
int limiteLlena = 77;       // Porcentaje para decir que esta llena

unsigned long ultimoReporte = 0;
unsigned long intervaloReporte = 2000;

// =======================
// CONECTAR WIFI
// =======================
void conectarWiFi() {
  Serial.println();
  Serial.println("================================");
  Serial.println("[WIFI] Conectando...");
  Serial.print("[WIFI] SSID: ");
  Serial.println(ssid);
  Serial.println("================================");

  WiFi.mode(WIFI_STA);
  WiFi.begin(ssid, password);

  int intentos = 0;

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    intentos++;

    Serial.print("[WIFI] Intento ");
    Serial.print(intentos);
    Serial.print(" estado=");
    Serial.println(WiFi.status());

    digitalWrite(LED_ESP32, !digitalRead(LED_ESP32));

    if (intentos >= 40) {
      Serial.println("[WIFI] No conecto. Reiniciando ESP32...");
      delay(2000);
      ESP.restart();
    }
  }

  digitalWrite(LED_ESP32, LOW);

  Serial.println();
  Serial.println("[WIFI] Conectado correctamente");
  Serial.print("[WIFI] IP asignada por la red: ");
  Serial.println(WiFi.localIP());

  Serial.print("[WIFI] MAC ESP32: ");
  Serial.println(WiFi.macAddress());

  Serial.print("[WIFI] Intensidad senal RSSI: ");
  Serial.print(WiFi.RSSI());
  Serial.println(" dBm");

  Serial.println("================================");
}

// =======================
// RECONECTAR MQTT
// =======================
void reconectarMQTT() {
  while (!client.connected()) {
    Serial.println();
    Serial.println("================================");
    Serial.println("[MQTT] Conectando...");
    Serial.print("[MQTT] Broker: ");
    Serial.println(mqtt_server);
    Serial.print("[MQTT] Puerto: ");
    Serial.println(mqtt_port);
    Serial.print("[MQTT] Client ID: ");
    Serial.println(client_id);
    Serial.println("================================");

    if (client.connect(client_id)) {
      Serial.println("[MQTT] Conectado correctamente");

      Serial.println("[MQTT] Topicos configurados:");
      Serial.print("[MQTT] Distancia: ");
      Serial.println(topic_caneca_distancia);
      Serial.print("[MQTT] Llena: ");
      Serial.println(topic_caneca_llena);

      client.publish(topic_caneca_llena, "ESP32_CONECTADO");
    } else {
      Serial.print("[MQTT] Fallo rc=");
      Serial.println(client.state());

      Serial.println("[MQTT] Posibles errores:");
      Serial.println("  - WiFi sin internet");
      Serial.println("  - Broker no disponible");
      Serial.println("  - Client ID repetido");
      Serial.println("  - Puerto bloqueado");

      Serial.println("[MQTT] Reintentando en 3 segundos...");
      delay(3000);
    }
  }
}

// =======================
// MEDIR DISTANCIA
// =======================
long medirDistanciaCM() {
  Serial.println();
  Serial.println("----- ULTRASONICO DEBUG -----");

  Serial.print("[ULTRA] TRIG GPIO: ");
  Serial.println(PIN_TRIG);

  Serial.print("[ULTRA] ECHO GPIO: ");
  Serial.println(PIN_ECHO);

  digitalWrite(PIN_TRIG, LOW);
  delayMicroseconds(2);

  digitalWrite(PIN_TRIG, HIGH);
  delayMicroseconds(10);

  digitalWrite(PIN_TRIG, LOW);

  duracion = pulseIn(PIN_ECHO, HIGH, 30000);

  Serial.print("[ULTRA] Duracion pulso: ");
  Serial.print(duracion);
  Serial.println(" us");

  if (duracion == 0) {
    Serial.println("[ULTRA] ERROR: Sin lectura del sensor");
    Serial.println("-----------------------------");
    return -1;
  }

  long distanciaCalculada = duracion * 0.034 / 2;

  Serial.print("[ULTRA] Distancia calculada: ");
  Serial.print(distanciaCalculada);
  Serial.println(" cm");

  Serial.println("-----------------------------");

  return distanciaCalculada;
}

// =======================
// PROCESAR CANECA
// =======================
void procesarCaneca() {
  if (millis() - ultimoReporte >= intervaloReporte) {
    ultimoReporte = millis();

    Serial.println();
    Serial.println("================================");
    Serial.println("[CANECA] Nuevo reporte");
    Serial.println("================================");

    distancia = medirDistanciaCM();

    if (distancia == -1) {
      Serial.println("[CANECA] No se pudo medir distancia");
      Serial.println("[MQTT] Publicando ERROR_SENSOR");

      bool okError = client.publish(topic_caneca_llena, "ERROR_SENSOR");

      Serial.print("[MQTT] Resultado publicacion error: ");
      Serial.println(okError ? "OK" : "FALLO");

      return;
    }

    int porcentaje = ((alturaTotal - distancia) * 100) / alturaTotal;
    porcentaje = constrain(porcentaje, 0, 100);

    String estadoLlena;

    if (porcentaje >= limiteLlena) {
      estadoLlena = "LLENA";
    } else {
      estadoLlena = "NO_LLENA";
    }

    Serial.println();
    Serial.println("----- CALCULO CANECA -----");
    Serial.print("[CANECA] Altura total: ");
    Serial.print(alturaTotal);
    Serial.println(" cm");

    Serial.print("[CANECA] Distancia medida: ");
    Serial.print(distancia);
    Serial.println(" cm");

    Serial.print("[CANECA] Porcentaje llenado: ");
    Serial.print(porcentaje);
    Serial.println(" %");

    Serial.print("[CANECA] Estado: ");
    Serial.println(estadoLlena);
    Serial.println("--------------------------");

    // =======================
    // PUBLICAR MQTT
    // =======================
    Serial.println();
    Serial.println("----- MQTT PUBLICACION -----");

    char bufferDistancia[16];
    sprintf(bufferDistancia, "%ld", distancia);

    Serial.print("[MQTT] Publicando distancia en: ");
    Serial.println(topic_caneca_distancia);
    Serial.print("[MQTT] Payload distancia: ");
    Serial.println(bufferDistancia);

    bool okDistancia = client.publish(topic_caneca_distancia, bufferDistancia);

    Serial.print("[MQTT] Resultado distancia: ");
    Serial.println(okDistancia ? "OK" : "FALLO");

    Serial.print("[MQTT] Publicando llena en: ");
    Serial.println(topic_caneca_llena);
    Serial.print("[MQTT] Payload llena: ");
    Serial.println(estadoLlena);

    bool okLlena = client.publish(topic_caneca_llena, estadoLlena.c_str());

    Serial.print("[MQTT] Resultado llena: ");
    Serial.println(okLlena ? "OK" : "FALLO");

    Serial.println("---------------------------");

    // =======================
    // RESUMEN
    // =======================
    Serial.println();
    Serial.println("----- RESUMEN -----");
    Serial.print("[RESUMEN] WiFi: ");
    Serial.println(WiFi.status() == WL_CONNECTED ? "CONECTADO" : "DESCONECTADO");

    Serial.print("[RESUMEN] IP: ");
    Serial.println(WiFi.localIP());

    Serial.print("[RESUMEN] MQTT: ");
    Serial.println(client.connected() ? "CONECTADO" : "DESCONECTADO");

    Serial.print("[RESUMEN] Distancia: ");
    Serial.print(distancia);
    Serial.println(" cm");

    Serial.print("[RESUMEN] Llenado: ");
    Serial.print(porcentaje);
    Serial.println(" %");

    Serial.print("[RESUMEN] Estado: ");
    Serial.println(estadoLlena);

    Serial.println("==============================");
  }
}

// =======================
// SETUP
// =======================
void setup() {
  Serial.begin(115200);
  delay(1000);

  pinMode(LED_ESP32, OUTPUT);
  pinMode(PIN_TRIG, OUTPUT);
  pinMode(PIN_ECHO, INPUT);

  digitalWrite(LED_ESP32, LOW);
  digitalWrite(PIN_TRIG, LOW);

  Serial.println();
  Serial.println("################################");
  Serial.println("# ESP32 CANECA INTELIGENTE");
  Serial.println("################################");

  Serial.println("[BOOT] Iniciando sistema...");
  Serial.print("[BOOT] TRIG conectado a GPIO");
  Serial.println(PIN_TRIG);
  Serial.print("[BOOT] ECHO conectado a GPIO");
  Serial.println(PIN_ECHO);

  Serial.print("[BOOT] Altura total caneca: ");
  Serial.print(alturaTotal);
  Serial.println(" cm");

  Serial.print("[BOOT] Limite llena: ");
  Serial.print(limiteLlena);
  Serial.println(" %");

  conectarWiFi();

  Serial.println("[BOOT] Configurando MQTT...");
  client.setServer(mqtt_server, mqtt_port);
  Serial.println("[BOOT] MQTT configurado");

  Serial.println("[BOOT] Sistema listo");
}

// =======================
// LOOP
// =======================
void loop() {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("[WIFI] Conexion perdida. Reconectando...");
    conectarWiFi();
  }

  if (!client.connected()) {
    reconectarMQTT();
  }

  client.loop();

  procesarCaneca();
}