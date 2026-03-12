const express = require('express');
const mqtt = require('mqtt');
const midtransClient = require('midtrans-client');
const bodyParser = require('body-parser');

const app = express();
app.use(bodyParser.json());

// --- KONFIGURASI HIVEMQ CLOUD ---
const mqttConfig = {
    host: 'xxxxxx.s1.eu.hivemq.cloud', // Ganti dengan Cluster URL Anda
    port: 8883,
    protocol: 'mqtts',
    username: 'YOUR_MQTT_USERNAME',    // Ganti dengan User di Access Management
    password: 'YOUR_MQTT_PASSWORD'
};

// Hubungkan ke HiveMQ Cloud
const mqttClient = mqtt.connect(mqttConfig);

mqttClient.on('connect', () => {
    console.log('✅ Terhubung ke HiveMQ Cloud');
});

// --- KONFIGURASI MIDTRANS ---
let snap = new midtransClient.Snap({
    isProduction: false, // Set true jika sudah live
    serverKey: 'YOUR_MIDTRANS_SERVER_KEY'
});

// --- ENDPOINT WEBHOOK ---
app.post('/midtrans-webhook', (req, res) => {
    const notification = req.body;

    // Verifikasi status transaksi melalui SDK Midtrans (Lebih Aman)
    snap.transaction.notification(notification)
        .then((statusResponse) => {
            const orderId = statusResponse.order_id;
            const transactionStatus = statusResponse.transaction_status;
            const fraudStatus = statusResponse.fraud_status;

            console.log(`Log Notifikasi: Order ID: ${orderId}. Status: ${transactionStatus}`);

            // Logika aksi berdasarkan status pembayaran
            if (transactionStatus == 'settlement') {
                // Publish ke MQTT Broker HiveMQ
                const topic = `pembayaran/${orderId}`;
                const payload = JSON.stringify({
                    message: "Pembayaran Berhasil",
                    order_id: orderId,
                    status: "PAID"
                });

                mqttClient.publish(topic, payload, { qos: 1 }, (err) => {
                    if (!err) console.log(`🚀 Pesan terkirim ke topik: ${topic}`);
                });
            }

            res.status(200).send('OK');
        })
        .catch((error) => {
            console.error("Error Verifikasi:", error);
            res.status(500).send('Error');
        });
});

app.listen(3000, () => console.log('🚀 Server bridge berjalan di port 3000'));
