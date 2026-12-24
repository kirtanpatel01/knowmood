import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  functions: {
    uploaduseravatar: {
      name: "Upload profile photos as square avatars",
      source: "./functions/uploaduseravatar/index.ts",
      externalPackages: ["sharp"],
    },
    sendcheckinreminders: {
      name: "Send gentle check-in push reminders",
      source: "./functions/sendcheckinreminders/index.ts",
      env: {
        VAPID_PUBLIC_KEY: {
          value: process.env.VAPID_PUBLIC_KEY,
          required: false,
          onUndefined: "skip",
        },
        VAPID_PRIVATE_KEY: {
          value: process.env.VAPID_PRIVATE_KEY,
          required: false,
          onUndefined: "skip",
        },
        VAPID_SUBJECT: {
          value: process.env.VAPID_SUBJECT ?? "mailto:noreply@knowmood.app",
          required: false,
          onUndefined: "skip",
        },
      },
    },
  },
  buckets: {
    avatars: { access: "private" },
  },
  triggers: {
    "crop-avatars": {
      type: "storage_object_created",
      function: "uploaduseravatar",
      bucket: "avatars",
      prefix: "avatars/",
      functionPath: "/object",
    },
    "check-in-reminders": {
      type: "schedule",
      function: "sendcheckinreminders",
      cron: "0 * * * *",
      functionPath: "/cron",
    },
  },
  // Declare your Neon services here
  preview: {
    realtime: true,
  },
  auth: true,
  // Branch policy: per-branch tuning
  branch: (branch) => {
    if (branch.isDefault) {
      // Default branch: no overrides, uses project defaults
      return {};
    }
    if (!branch.exists) {
      // New non-default branches: auto-expire
      // Run `neon checkout <name>` to create a new branch with these settings
      return { ttl: "7d" };
    }
    // Existing branch: no changes
    return {};
  },
});
