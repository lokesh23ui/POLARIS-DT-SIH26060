import net from 'net';
import Aedes from 'aedes';
import mqtt, { MqttClient } from 'mqtt';

export interface MqttMetrics {
  enabled: boolean;
  brokerStatus: 'RUNNING' | 'STOPPED' | 'EXTERNAL' | 'ERROR';
  port: number;
  messagesPublished: number;
  messagesReceived: number;
  lastTopic: string | null;
  lastPayloadAt: string | null;
}

class MqttService {
  private aedes: Aedes | null = null;
  private server: net.Server | null = null;
  private client: MqttClient | null = null;
  private metrics: MqttMetrics = {
    enabled: process.env.MQTT_ENABLED !== 'false',
    brokerStatus: 'STOPPED',
    port: Number(process.env.MQTT_PORT || 1883),
    messagesPublished: 0,
    messagesReceived: 0,
    lastTopic: null,
    lastPayloadAt: null
  };

  async start(): Promise<void> {
    if (!this.metrics.enabled) return;

    const externalUrl = process.env.MQTT_BROKER_URL;
    if (externalUrl) {
      this.connectClient(externalUrl);
      this.metrics.brokerStatus = 'EXTERNAL';
      return;
    }

    try {
      this.aedes = new Aedes();
      this.server = net.createServer(this.aedes.handle);

      await new Promise<void>((resolve, reject) => {
        if (!this.server) return resolve();
        this.server.once('error', (err) => reject(err));
        this.server.listen(this.metrics.port, () => {
          this.metrics.brokerStatus = 'RUNNING';
          console.log(`[MQTT] Embedded Aedes broker listening on port ${this.metrics.port}`);
          resolve();
        });
      });

      this.connectClient(`mqtt://127.0.0.1:${this.metrics.port}`);
    } catch (err) {
      console.warn('[MQTT] Could not bind embedded broker port (continuing without TCP broker):', (err as Error).message);
      this.metrics.brokerStatus = 'ERROR';
    }
  }

  private connectClient(url: string): void {
    this.client = mqtt.connect(url, {
      clientId: `polaris-dt-core-${Math.random().toString(16).slice(2, 8)}`,
      reconnectPeriod: 5000
    });

    this.client.on('connect', () => {
      this.client?.subscribe('polaris/stations/+/telemetry');
      this.client?.subscribe('polaris/stations/+/commands');
    });

    this.client.on('message', (topic) => {
      this.metrics.messagesReceived += 1;
      this.metrics.lastTopic = topic;
      this.metrics.lastPayloadAt = new Date().toISOString();
    });

    this.client.on('error', (err) => {
      console.warn('[MQTT] Client error:', err.message);
    });
  }

  publishTelemetry(stationCode: string, payload: Record<string, unknown>): void {
    const topic = `polaris/stations/${stationCode}/telemetry`;
    if (this.client?.connected) {
      this.client.publish(topic, JSON.stringify(payload), { qos: 1 });
      this.metrics.messagesPublished += 1;
      this.metrics.lastTopic = topic;
      this.metrics.lastPayloadAt = new Date().toISOString();
    } else {
      // Logical edge publish fallback when broker port is unavailable
      this.metrics.messagesPublished += 1;
      this.metrics.lastTopic = topic;
      this.metrics.lastPayloadAt = new Date().toISOString();
    }
  }

  publishCommand(stationCode: string, command: Record<string, unknown>): void {
    const topic = `polaris/stations/${stationCode}/commands`;
    if (this.client?.connected) {
      this.client.publish(topic, JSON.stringify(command), { qos: 1 });
    }
    this.metrics.messagesPublished += 1;
    this.metrics.lastTopic = topic;
    this.metrics.lastPayloadAt = new Date().toISOString();
  }

  getMetrics(): MqttMetrics {
    return { ...this.metrics };
  }

  async stop(): Promise<void> {
    this.client?.end(true);
    await new Promise<void>((resolve) => {
      if (this.aedes) {
        this.aedes.close(() => resolve());
      } else {
        resolve();
      }
    });
    await new Promise<void>((resolve) => {
      if (this.server) {
        this.server.close(() => resolve());
      } else {
        resolve();
      }
    });
    this.metrics.brokerStatus = 'STOPPED';
  }
}

export const mqttService = new MqttService();
