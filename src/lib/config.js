const config = {
  appName: "StageFast.co",
  appTagline: "AI Virtual Home Staging for Real Estate",
  supportEmail: "support@stagefast.co",
  auth: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    },
    secret: process.env.NEXTAUTH_SECRET,
    url: process.env.NEXTAUTH_URL || "https://stagefast.co",
    webhook_url:
      process.env.WEBHOOK_URL || process.env.NEXTAUTH_URL || "https://stagefast.co",
  },
  paddle: {
    clientToken: process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN,
    webhookSecret: process.env.PADDLE_WEBHOOK_SECRET,
    plans: {
      basic: {
        id: "basic",
        priceId: "pri_01m8r9mbrrm8vy60z6j5ne0v3m",
        name: "Basic Pack",
        credits: 100,
        price: 900, // $9.00
      },
      standard: {
        id: "standard",
        priceId: "pri_01m8r9mwrbzvmjsv9rm2a9byz9",
        name: "Standard Pack",
        credits: 250,
        price: 1900, // $19.00
      },
      pro: {
        id: "pro",
        priceId: "pri_01m8r9n7pe6yax66scceg39z14",
        name: "Professional Pack",
        credits: 600,
        price: 3900, // $39.00
      },
      business: {
        id: "business",
        priceId: "pri_01m8r9np68x4h0qz2pbmbwj679",
        name: "Business Pack",
        credits: 2000,
        price: 9900, // $99.00
      },
    },
  },
  // Оставлено пустым для обратной совместимости со старыми утилитами сборки
  stripe: {
    publishableKey: "",
    secretKey: "",
    webhookSecret: "",
    plans: {},
  },
  ai: {
    apiKey: process.env.MUAPIAPP_API_KEY,
    generationCost: 6, // 6 credits per AI staging layout generation
  },
  db: {
    url: process.env.DATABASE_URL,
  },
};

export default config;
