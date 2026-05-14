const schemaExample = {
  amount: '1000.00',
  currency: 'NGN',
  date: '2025-12-13',
  customerName: 'Jane Doe',
  receiptId: 'ABC12345',
  transactionRef: '88938289276',
  vendor: 'Quickteller',
  rawText: '',
  lineItems: [{ description: 'Item', qty: 1, price: '1000.00' }],
};

// two short few-shot examples: (1) simple, (2) missing fields -> empty strings
const fewShot = [
  {
    role: 'user',
    content:
      'Image description: "A transaction receipt, amount ₦2,500.00, customer John Doe, reference 88938289276". Return only JSON.',
  },
  {
    role: 'assistant',
    content: JSON.stringify({
      ...schemaExample,
      amount: '2500.00',
      currency: 'NGN',
      date: '2025-12-01',
      customerName: 'John Doe',
      referenceId: '',
      transactionRef: '88938289276',
      vendor: 'Transaction Merchant',
      rawText: 'Receipt ...',
      lineItems: [],
    }),
  },
  {
    role: 'user',
    content:
      'Image description: "Receipt shows only vendor: SuperMart". Return JSON (use empty strings where missing). Return only JSON.',
  },
  {
    role: 'assistant',
    content: JSON.stringify({
      ...schemaExample,
      amount: '',
      currency: '',
      date: '',
      customerName: '',
      receiptId: '',
      transactionRef: '',
      vendor: 'SuperMart',
      rawText: 'SuperMart receipt',
      lineItems: [],
    }),
  },
];

export const messages = [
  {
    role: 'system',
    content:
      'You are a strict extractor — return EXACTLY ONE valid JSON object matching the schema. Use empty strings or empty arrays when values are missing. Do NOT add prose or markdown.',
  },
  ...fewShot,
  {
    role: 'user',
    content: `Now extract fields from the attached image. Schema example:\n${JSON.stringify(schemaExample)}`,
  },
];
