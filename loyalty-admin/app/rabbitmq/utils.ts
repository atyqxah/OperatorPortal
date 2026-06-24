export const getNameWithEnvironment = (name: string): string => {
  return `${process.env.QUEUE_ENV === 'local' ? 'TEST/' : ''}${name}`;
};
