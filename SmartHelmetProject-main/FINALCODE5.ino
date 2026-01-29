#include <WiFi.h>
#include <HTTPClient.h>
#include <Wire.h>
#include <MAX30105.h>
#include "Adafruit_MPU6050.h"
#include "Adafruit_Sensor.h"
#include <TinyGPSPlus.h>

// Wi-Fi credentials
const char* ssid = "AV GIRLS PENTHOUSE 2_5G";
const char* password = "AV@PENTHOUSE2";

// Backend API endpoint (FastAPI running system IP)
String serverName = "http:// 192.168.1.12:8000/helmet-data";

// Modules
MAX30105 particleSensor;
Adafruit_MPU6050 mpu;
TinyGPSPlus gps;

// GPS Serial
HardwareSerial GPSModule(1);
#define GPS_TX 12
#define GPS_RX 13

// SIM800L Serial
#include <SoftwareSerial.h>
SoftwareSerial sim800(17, 16); // TX, RX

// Sensor Pins
#define MQ3_PIN 34
#define IR_PIN 14
#define BUZZER_PIN 25

// Thresholds
int alcoholThreshold = 500;
int fallThreshold = 30;
int heartRateThreshold = 50;
int spo2Threshold = 90;

// Emergency contacts
String emergencyNumbers[] = {
  "+919676709307", "+919989295972", "+919398524158"
};

// Variables
int heartRate = 0;
int spo2 = 0;
int eegSim = 0;
bool fallDetected = false;
bool helmetWorn = false;

void setup() {
  Serial.begin(115200);
  Wire.begin();

  pinMode(IR_PIN, INPUT);
  pinMode(MQ3_PIN, INPUT);
  pinMode(BUZZER_PIN, OUTPUT);

  GPSModule.begin(9600, SERIAL_8N1, GPS_TX, GPS_RX);
  sim800.begin(9600);

  if (!mpu.begin()) {
    Serial.println("MPU6050 not found!");
    while (1);
  }

  if (!particleSensor.begin(Wire, I2C_SPEED_STANDARD)) {
    Serial.println("MAX30105 not found!");
    while (1);
  }
  particleSensor.setup();

  WiFi.begin(ssid, password);
  Serial.print("Connecting to WiFi");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\nConnected to WiFi!");
  Serial.println(WiFi.localIP());
}

void loop() {
  // Helmet detection
  helmetWorn = digitalRead(IR_PIN) == HIGH;

  // Alcohol detection
  int alcoholLevel = analogRead(MQ3_PIN);

  // MPU6050 fall detection
  sensors_event_t a, g, temp;
  mpu.getEvent(&a, &g, &temp);
  float acc = sqrt(a.acceleration.x * a.acceleration.x +
                   a.acceleration.y * a.acceleration.y +
                   a.acceleration.z * a.acceleration.z);
  fallDetected = (acc > fallThreshold);

  // MAX30105 readings
  long ir = particleSensor.getIR();
  long red = particleSensor.getRed();
  heartRate = map(red % 1000, 0, 1000, 60, 100);
  spo2 = map(ir % 1000, 0, 1000, 90, 100);
  eegSim = random(50, 100); // Fake EEG data

  // 🛰 Send to Backend Server
  if (WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    http.begin(serverName);
    http.addHeader("Content-Type", "application/json");

    String jsonData = "{\"heart_rate\":" + String(heartRate) +
                      ",\"spo2\":" + String(spo2) +
                      ",\"alcohol_level\":" + String(alcoholLevel) +
                      ",\"fall_detected\":" + String(fallDetected ? "true" : "false") +
                      ",\"helmet_worn\":" + String(helmetWorn ? "true" : "false") + "}";

    int httpResponseCode = http.POST(jsonData);

    Serial.print("POST Response: ");
    Serial.println(httpResponseCode);

    http.end();
  } else {
    Serial.println("WiFi not connected!");
  }

  // Emergency alert logic
  if (fallDetected || alcoholLevel > alcoholThreshold || heartRate < heartRateThreshold || spo2 < spo2Threshold) {
    digitalWrite(BUZZER_PIN, HIGH);
    sendSMS(alcoholLevel);
    delay(3000);
  } else {
    digitalWrite(BUZZER_PIN, LOW);
  }

  delay(2000); // send every 2 seconds
}

void sendSMS(int alcoholLevel) {
  String status = (heartRate > heartRateThreshold && spo2 > spo2Threshold && alcoholLevel < alcoholThreshold)
                      ? "Person is fine."
                      : "Person is not fine.";

  String gpsLink = "";
  while (GPSModule.available()) {
    gps.encode(GPSModule.read());
    if (gps.location.isUpdated()) {
      gpsLink = "https://maps.google.com/?q=" + String(gps.location.lat(), 6) + "," + String(gps.location.lng(), 6);
      break;
    }
  }

  String msg = status + "\nHeart Rate: " + String(heartRate) +
               "\nSpO2: " + String(spo2) +
               "\nAlcohol: " + String(alcoholLevel) +
               "\nLocation: " + gpsLink;

  for (String number : emergencyNumbers) {
    sim800.println("AT+CMGF=1");
    delay(100);
    sim800.println("AT+CMGS=\"" + number + "\"");
    delay(100);
    sim800.print(msg);
    delay(100);
    sim800.write(26); // Ctrl+Z
    delay(3000);
  }
}
