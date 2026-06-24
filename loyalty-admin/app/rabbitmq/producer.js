import { v4 as randomUUID } from 'uuid';

class Producer {
  constructor(channel, replyQueueName, eventEmitter) {
    this.channel = channel;
    this.replyQueueName = replyQueueName;
    this.eventEmitter = eventEmitter;
  }

  produceMessage(queue, data, operationKey) {
    const uuid = randomUUID();
    try {
      let headers = {};
      if (operationKey) {
        headers = {
          operationKey,
        };
      }

      this.channel.sendToQueue(queue, Buffer.from(JSON.stringify(data)), {
        correlationId: uuid,
        replyTo: this.replyQueueName,
        expiration: 10000,
        headers,
      });

      return new Promise((resolve, reject) => {
        this.eventEmitter.once(uuid, data => {
          const reply = JSON.parse(data.content.toString());
          resolve(reply);
        });
      });
    } catch (error) {
      console.error('error in produceRPCMessages', error);
      return new Promise((resolve, reject) => {
        reject(error);
      });
    }
  }
}

export default Producer;
