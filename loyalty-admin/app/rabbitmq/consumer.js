class Consumer {
  constructor(channel, replyQueueName, eventEmitter) {
    this.channel = channel;
    this.replyQueueName = replyQueueName;
    this.eventEmitter = eventEmitter;
  }

  consumeMessages() {
    console.log('Ready to consume messages...', this.replyQueueName);

    this.channel.consume(
      this.replyQueueName,
      message => {
        if (!message) {
          return;
        }
        console.log('the rpc response:', JSON.parse(message.content.toString()));
        this.eventEmitter.emit(message.properties.correlationId.toString(), message);
      },
      {
        noAck: true,
      }
    );
  }
}

export default Consumer;
