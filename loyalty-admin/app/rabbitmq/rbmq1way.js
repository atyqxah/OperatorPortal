import amqp from 'amqplib';

class Rbmq1WayClient {
  MQChannel;
  MQConnection;
  // initialize rabbitmq connection
  async connectQueue() {
    try {
      this.MQConnection = await amqp.connect(process.env.RABBITMQ_URL);
      this.MQChannel = await this.MQConnection.createChannel();

      // handle exit event signal
      process.once('SIGINT', () => {
        this.MQConnection.close();
      });
    } catch (error) {
      console.log(error);
    }
  }

  // publish to queue
  async publishToQueue(queue_name, data) {
    try {
      if (this.MQConnection === undefined) {
        await this.connectQueue();
      }
      await this.MQChannel.assertQueue(queue_name, { durable: false });
      await this.MQChannel.sendToQueue(queue_name, Buffer.from(JSON.stringify(data)));
      return true;
    } catch (error) {
      console.log(error);
    }
  }
}

export default new Rbmq1WayClient();
