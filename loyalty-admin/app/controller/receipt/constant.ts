export const spayAndBoostQuery = [
  {
    AND: {
      campaignInput: {
        path: ['SPAY'],
        not: null,
      },
    },
  },
  {
    AND: {
      campaignInput: {
        path: ['BOOST'],
        not: null,
      },
    },
  },
];

export const spayAndBoostCompletedQuery = [
  {
    AND: {
      campaignInput: {
        path: ['SPAY', 'deliveryStatus'],
        equals: 'DELIVERED',
      },
    },
  },
  {
    AND: {
      campaignInput: {
        path: ['BOOST', 'deliveryStatus'],
        equals: 'DELIVERED',
      },
    },
  },
];
