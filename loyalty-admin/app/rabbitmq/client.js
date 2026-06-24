import { connect } from 'amqplib';
import EventEmitter from 'events';

import Consumer from './consumer';
import Producer from './producer';

class RabbitMQClient {
  constructor() {
    this.isInitialized = false;
    this.workerInitialized = false;
  }

  static getInstance() {
    if (!RabbitMQClient.instance) {
      RabbitMQClient.instance = new RabbitMQClient();
    }
    return RabbitMQClient.instance;
  }

  async initialize() {
    if (this.isInitialized) {
      return;
    }
    try {
      // console.log('rabbitmq url', process.env.RABBITMQ_URL)
      this.connection = await connect(process.env.RABBITMQ_URL, {
        clientProperties: {
          connection_name: 'api-gateway',
        },
      });

      this.producerChannel = await this.connection.createChannel();
      this.consumerChannel = await this.connection.createChannel();

      const { queue: replyQueueName } = await this.consumerChannel.assertQueue('', {
        exclusive: true,
      });

      this.eventEmitter = new EventEmitter();
      this.producer = new Producer(
        this.producerChannel,
        replyQueueName,
        this.eventEmitter
      );
      this.consumer = new Consumer(
        this.consumerChannel,
        replyQueueName,
        this.eventEmitter
      );

      this.consumer.consumeMessages();

      this.isInitialized = true;
    } catch (error) {
      console.log('rabbitmq error...', error);
    }
  }

  async initializeNonRPC() {
    if (this.workerInitialized) {
      console.info('rabbitmq alredy initialized');
      return;
    }
    console.info('initalizing rabbitmq');
    try {
      this.connection = await connect(process.env.RABBITMQ_URL, {
        clientProperties: {
          connection_name: 'worker',
        },
      });

      this.channel = await this.connection.createChannel();
      this.workerInitialized = true;
      console.info('rabbitmq status workerInitialized:', this.workerInitialized);
    } catch (error) {
      console.error('rabbitmq error...', error);
      // handle exit event signal
      process.once('SIGINT', () => {
        this?.connection?.close();
      });
    }
  }

  async produce(queueName, data, operationKey) {
    if (!this.isInitialized) {
      await this.initialize();
    }
    return await this.producer.produceMessage(queueName, data, operationKey);
  }
}

export default RabbitMQClient.getInstance();
