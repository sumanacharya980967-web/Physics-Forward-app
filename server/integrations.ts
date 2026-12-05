import crypto from 'crypto';

export interface IntegrationStatusItem {
  key: string;
  name: string;
  category: 'payment' | 'auth' | 'notifications' | 'live_class' | 'storage' | 'database';
  configured: boolean;
  mode: 'live' | 'foundation_local' | 'unconfigured';
  requiredEnvVars: string[];
  notes: string;
}

export interface PaymentVerificationResult {
  verified: boolean;
  mode: 'gateway_webhook' | 'gateway_signature' | 'unconfigured';
  provider: 'razorpay' | 'stripe' | 'unconfigured';
  reason?: string;
}

export interface GatewayOrderResult {
  configured: boolean;
  mode: 'live' | 'unconfigured';
  provider: 'razorpay' | 'stripe' | 'unconfigured';
  gatewayOrderId?: string;
  publicKeyId?: string;
  clientSecret?: string;
  reason?: string;
}

export interface GatewayRefundResult {
  configured: boolean;
  success: boolean;
  mode: 'live' | 'unconfigured';
  provider: 'razorpay' | 'stripe' | 'unconfigured';
  gatewayRefundId?: string;
  reason?: string;
}

/**
 * PaymentGatewayAdapter
 * Clean interface for Razorpay / Stripe external payment providers.
 * Credentials are read strictly from process.env; raw card/CVV numbers are never accepted or persisted.
 */
export const PaymentGatewayAdapter = {
  getProvider(): 'razorpay' | 'stripe' | 'unconfigured' {
    if (!this.isConfigured()) return 'unconfigured';
    const explicit = (process.env.PAYMENT_GATEWAY_PROVIDER || '').trim().toLowerCase();
    if (explicit === 'stripe') return 'stripe';
    if (explicit === 'razorpay') return 'razorpay';
    const keyId = (process.env.PAYMENT_GATEWAY_KEY_ID || '').trim();
    if (keyId.startsWith('pk_') || keyId.startsWith('sk_')) return 'stripe';
    return 'razorpay';
  },

  getPublicKeyId(): string | undefined {
    const keyId = (process.env.PAYMENT_GATEWAY_KEY_ID || '').trim();
    return keyId || undefined;
  },

  isConfigured(): boolean {
    return Boolean(
      process.env.PAYMENT_GATEWAY_KEY_ID &&
        process.env.PAYMENT_GATEWAY_KEY_ID.trim() &&
        process.env.PAYMENT_GATEWAY_KEY_SECRET &&
        process.env.PAYMENT_GATEWAY_KEY_SECRET.trim()
    );
  },

  hasWebhookSecret(): boolean {
    return Boolean(
      process.env.PAYMENT_GATEWAY_WEBHOOK_SECRET &&
        process.env.PAYMENT_GATEWAY_WEBHOOK_SECRET.trim()
    );
  },

  verifyWebhookSignature(
    rawPayload: string,
    headersOrSig?: string | Record<string, string | string[] | undefined>
  ): PaymentVerificationResult {
    const secret = process.env.PAYMENT_GATEWAY_WEBHOOK_SECRET?.trim();
    const provider = this.getProvider();
    if (!secret) {
      return {
        verified: false,
        mode: 'unconfigured',
        provider: 'unconfigured',
        reason: 'PAYMENT_GATEWAY_WEBHOOK_SECRET is not configured in environment variables.'
      };
    }

    let providedSignature: string | undefined;
    let stripeHeader: string | undefined;
    if (typeof headersOrSig === 'string') {
      providedSignature = headersOrSig;
    } else if (headersOrSig && typeof headersOrSig === 'object') {
      const pick = (k: string) => {
        const v = headersOrSig[k];
        return Array.isArray(v) ? v[0] : v;
      };
      stripeHeader = pick('stripe-signature');
      providedSignature =
        pick('x-webhook-signature') ||
        pick('x-razorpay-signature') ||
        stripeHeader;
    }

    if (!providedSignature) {
      return {
        verified: false,
        mode: 'gateway_webhook',
        provider,
        reason: 'Missing webhook signature header.'
      };
    }

    try {
      // Support Stripe v1 signature header: t=<ts>,v1=<hmac_hex>
      if (stripeHeader && stripeHeader.includes('t=') && stripeHeader.includes('v1=')) {
        const parts = Object.fromEntries(
          stripeHeader.split(',').map(part => {
            const idx = part.indexOf('=');
            return idx > 0 ? [part.slice(0, idx).trim(), part.slice(idx + 1).trim()] : ['', ''];
          })
        );
        if (!parts.t || !parts.v1) {
          return {
            verified: false,
            mode: 'gateway_webhook',
            provider: 'stripe',
            reason: 'Malformed Stripe webhook signature header.'
          };
        }
        const tsSeconds = Number(parts.t);
        const nowSeconds = Math.floor(Date.now() / 1000);
        if (!Number.isFinite(tsSeconds) || Math.abs(nowSeconds - tsSeconds) > 300) {
          return {
            verified: false,
            mode: 'gateway_webhook',
            provider: 'stripe',
            reason: 'Stripe webhook timestamp outside allowed 5-minute tolerance window.'
          };
        }
        const expected = crypto
          .createHmac('sha256', secret)
          .update(`${parts.t}.${rawPayload}`)
          .digest('hex');
        const a = Buffer.from(expected, 'utf8');
        const b = Buffer.from(parts.v1, 'utf8');
        if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
          return {
            verified: false,
            mode: 'gateway_webhook',
            provider: 'stripe',
            reason: 'Stripe webhook signature mismatch.'
          };
        }
        return { verified: true, mode: 'gateway_webhook', provider: 'stripe' };
      }

      const expected = crypto
        .createHmac('sha256', secret)
        .update(rawPayload)
        .digest('hex');
      const a = Buffer.from(expected, 'utf8');
      const b = Buffer.from(providedSignature.trim(), 'utf8');
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return {
          verified: false,
          mode: 'gateway_webhook',
          provider,
          reason: 'Webhook HMAC signature mismatch.'
        };
      }
      return { verified: true, mode: 'gateway_webhook', provider };
    } catch {
      return {
        verified: false,
        mode: 'gateway_webhook',
        provider,
        reason: 'Signature verification error.'
      };
    }
  },

  verifyCheckoutSignature(params: {
    gatewayOrderId: string;
    gatewayPaymentId: string;
    signature: string;
  }): PaymentVerificationResult {
    const keySecret = process.env.PAYMENT_GATEWAY_KEY_SECRET?.trim();
    const provider = this.getProvider();
    if (!this.isConfigured() || !keySecret) {
      return {
        verified: false,
        mode: 'unconfigured',
        provider: 'unconfigured',
        reason: 'PAYMENT_GATEWAY_KEY_ID / PAYMENT_GATEWAY_KEY_SECRET are not configured.'
      };
    }
    if (!params.gatewayOrderId || !params.gatewayPaymentId || !params.signature) {
      return {
        verified: false,
        mode: 'gateway_signature',
        provider,
        reason: 'Missing gatewayOrderId, gatewayPaymentId, or signature.'
      };
    }
    try {
      const payload = `${params.gatewayOrderId}|${params.gatewayPaymentId}`;
      const expected = crypto
        .createHmac('sha256', keySecret)
        .update(payload)
        .digest('hex');
      const a = Buffer.from(expected, 'utf8');
      const b = Buffer.from(params.signature.trim(), 'utf8');
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return {
          verified: false,
          mode: 'gateway_signature',
          provider,
          reason: 'Checkout payment signature mismatch.'
        };
      }
      return { verified: true, mode: 'gateway_signature', provider };
    } catch {
      return {
        verified: false,
        mode: 'gateway_signature',
        provider,
        reason: 'Checkout signature verification failed.'
      };
    }
  },

  async createGatewayOrder(params: {
    amountMinorUnits: number;
    currency: string;
    receipt: string;
    notes?: Record<string, string>;
  }): Promise<GatewayOrderResult> {
    if (!this.isConfigured()) {
      return {
        configured: false,
        mode: 'unconfigured',
        provider: 'unconfigured',
        reason: 'External payment gateway credentials (PAYMENT_GATEWAY_KEY_ID, PAYMENT_GATEWAY_KEY_SECRET) are not configured.'
      };
    }

    const provider = this.getProvider();
    const keyId = process.env.PAYMENT_GATEWAY_KEY_ID!.trim();
    const keySecret = process.env.PAYMENT_GATEWAY_KEY_SECRET!.trim();

    if (provider === 'stripe') {
      const body = new URLSearchParams({
        amount: String(Math.max(100, Math.round(params.amountMinorUnits))),
        currency: (params.currency || 'inr').toLowerCase(),
        'metadata[receipt]': params.receipt
      });
      const resp = await fetch('https://api.stripe.com/v1/payment_intents', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${keySecret}`,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body
      });
      const data = (await resp.json()) as { id?: string; client_secret?: string; error?: { message?: string } };
      if (!resp.ok || !data.id) {
        throw new Error(data?.error?.message || 'Stripe PaymentIntent creation failed.');
      }
      return {
        configured: true,
        mode: 'live',
        provider: 'stripe',
        gatewayOrderId: data.id,
        publicKeyId: keyId,
        clientSecret: data.client_secret
      };
    }

    // Razorpay Orders API
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const resp = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        amount: Math.max(100, Math.round(params.amountMinorUnits)),
        currency: (params.currency || 'INR').toUpperCase(),
        receipt: params.receipt,
        notes: params.notes || {}
      })
    });
    const data = (await resp.json()) as { id?: string; error?: { description?: string } };
    if (!resp.ok || !data.id) {
      throw new Error(data?.error?.description || 'Razorpay Order creation failed.');
    }
    return {
      configured: true,
      mode: 'live',
      provider: 'razorpay',
      gatewayOrderId: data.id,
      publicKeyId: keyId
    };
  },

  async initiateGatewayRefund(params: {
    gatewayPaymentId?: string;
    amountMinorUnits: number;
    reason?: string;
  }): Promise<GatewayRefundResult> {
    if (!this.isConfigured() || !params.gatewayPaymentId) {
      return {
        configured: false,
        success: false,
        mode: 'unconfigured',
        provider: 'unconfigured',
        reason: !this.isConfigured()
          ? 'External payment gateway credentials are not configured.'
          : 'No gateway payment ID attached to this order.'
      };
    }

    const provider = this.getProvider();
    const keyId = process.env.PAYMENT_GATEWAY_KEY_ID!.trim();
    const keySecret = process.env.PAYMENT_GATEWAY_KEY_SECRET!.trim();

    if (provider === 'stripe') {
      const body = new URLSearchParams({
        payment_intent: params.gatewayPaymentId,
        amount: String(Math.max(100, Math.round(params.amountMinorUnits))),
        reason: 'requested_by_customer'
      });
      const resp = await fetch('https://api.stripe.com/v1/refunds', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${keySecret}`,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body
      });
      const data = (await resp.json()) as { id?: string; error?: { message?: string } };
      if (!resp.ok || !data.id) {
        return {
          configured: true,
          success: false,
          mode: 'live',
          provider: 'stripe',
          reason: data?.error?.message || 'Stripe refund failed.'
        };
      }
      return {
        configured: true,
        success: true,
        mode: 'live',
        provider: 'stripe',
        gatewayRefundId: data.id
      };
    }

    const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const resp = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(params.gatewayPaymentId)}/refund`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        amount: Math.max(100, Math.round(params.amountMinorUnits)),
        notes: { reason: params.reason || 'Admin approved refund' }
      })
    });
    const data = (await resp.json()) as { id?: string; error?: { description?: string } };
    if (!resp.ok || !data.id) {
      return {
        configured: true,
        success: false,
        mode: 'live',
        provider: 'razorpay',
        reason: data?.error?.description || 'Razorpay refund failed.'
      };
    }
    return {
      configured: true,
      success: true,
      mode: 'live',
      provider: 'razorpay',
      gatewayRefundId: data.id
    };
  }
};

/**
 * LiveClassProviderAdapter
 * Interface for Google Meet / Zoom / YouTube Live external room provisioning.
 */
export const LiveClassProviderAdapter = {
  isConfigured(): boolean {
    return Boolean(process.env.LIVE_MEET_PROVIDER && process.env.LIVE_MEET_API_KEY);
  },

  validateJoinUrl(url?: string): boolean {
    if (!url || typeof url !== 'string') return false;
    try {
      const parsed = new URL(url.trim());
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  }
};

export interface ChannelDispatchOutcome {
  configured: boolean;
  provider: string;
  accepted: boolean;
  status: 'sent' | 'queued' | 'failed' | 'skipped';
  providerReference?: string;
  failureReason?: string;
}

/**
 * NotificationTransportAdapter
 * Server-side interface for Push (FCM / Web Push), Email (SMTP), SMS, and WhatsApp Business API.
 * Credentials are read strictly from process.env and never exposed to client apps.
 * Never claims delivery when provider credentials are unconfigured.
 */
export const NotificationTransportAdapter = {
  isSmtpConfigured(): boolean {
    return Boolean(process.env.SMTP_HOST?.trim() && process.env.SMTP_USER?.trim());
  },

  isSmsConfigured(): boolean {
    return Boolean(process.env.SMS_PROVIDER_API_KEY?.trim());
  },

  isMobilePushConfigured(): boolean {
    return Boolean(process.env.FCM_SERVER_KEY?.trim());
  },

  isWebPushConfigured(): boolean {
    return Boolean(process.env.VAPID_PUBLIC_KEY?.trim() && process.env.VAPID_PRIVATE_KEY?.trim());
  },

  isWhatsAppConfigured(): boolean {
    return Boolean(
      process.env.WHATSAPP_CLOUD_API_TOKEN?.trim() &&
        process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()
    );
  },

  getChannelReadiness() {
    return {
      inApp: { configured: true, mode: 'live' as const, provider: 'central_database' },
      web: { configured: true, mode: 'live' as const, provider: 'central_sse_api' },
      push: {
        configured: this.isMobilePushConfigured(),
        mode: this.isMobilePushConfigured() ? ('live' as const) : ('unconfigured' as const),
        provider: this.isMobilePushConfigured() ? (process.env.PUSH_PROVIDER || 'fcm') : 'unconfigured',
        requiredEnvVars: ['PUSH_PROVIDER', 'FCM_SERVER_KEY']
      },
      webPush: {
        configured: this.isWebPushConfigured(),
        mode: this.isWebPushConfigured() ? ('live' as const) : ('unconfigured' as const),
        provider: this.isWebPushConfigured() ? 'web_push_vapid' : 'unconfigured',
        requiredEnvVars: ['VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY']
      },
      email: {
        configured: this.isSmtpConfigured(),
        mode: this.isSmtpConfigured() ? ('live' as const) : ('unconfigured' as const),
        provider: this.isSmtpConfigured() ? 'smtp' : 'unconfigured',
        requiredEnvVars: ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM']
      },
      sms: {
        configured: this.isSmsConfigured(),
        mode: this.isSmsConfigured() ? ('live' as const) : ('unconfigured' as const),
        provider: this.isSmsConfigured() ? (process.env.SMS_PROVIDER || 'sms_gateway') : 'unconfigured',
        requiredEnvVars: ['SMS_PROVIDER', 'SMS_PROVIDER_API_KEY', 'SMS_SENDER_ID']
      },
      whatsapp: {
        configured: this.isWhatsAppConfigured(),
        mode: this.isWhatsAppConfigured() ? ('live' as const) : ('unconfigured' as const),
        provider: this.isWhatsAppConfigured() ? 'whatsapp_cloud_api' : 'unconfigured',
        requiredEnvVars: ['WHATSAPP_CLOUD_API_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID']
      }
    };
  },

  async dispatchExternalChannel(params: {
    channel: 'push' | 'email' | 'sms' | 'whatsapp';
    recipientAddress?: string;
    deviceTokens?: string[];
    title: string;
    body: string;
  }): Promise<ChannelDispatchOutcome> {
    if (params.channel === 'push') {
      if (!this.isMobilePushConfigured()) {
        return {
          configured: false,
          provider: 'unconfigured',
          accepted: false,
          status: 'skipped',
          failureReason: 'Mobile Push provider (FCM_SERVER_KEY) is not configured.'
        };
      }
      const tokens = (params.deviceTokens || []).filter(Boolean);
      if (tokens.length === 0) {
        return {
          configured: true,
          provider: process.env.PUSH_PROVIDER || 'fcm',
          accepted: false,
          status: 'skipped',
          failureReason: 'No active mobile push device tokens registered for recipient.'
        };
      }
      try {
        const resp = await fetch('https://fcm.googleapis.com/fcm/send', {
          method: 'POST',
          headers: {
            Authorization: `key=${process.env.FCM_SERVER_KEY!.trim()}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            registration_ids: tokens,
            notification: { title: params.title, body: params.body }
          })
        });
        if (!resp.ok) {
          return {
            configured: true,
            provider: process.env.PUSH_PROVIDER || 'fcm',
            accepted: false,
            status: 'failed',
            failureReason: `Push provider HTTP ${resp.status}`
          };
        }
        const json = (await resp.json().catch(() => ({}))) as { multicast_id?: string | number };
        return {
          configured: true,
          provider: process.env.PUSH_PROVIDER || 'fcm',
          accepted: true,
          status: 'sent',
          providerReference: json.multicast_id ? String(json.multicast_id) : undefined
        };
      } catch (err) {
        return {
          configured: true,
          provider: process.env.PUSH_PROVIDER || 'fcm',
          accepted: false,
          status: 'failed',
          failureReason: err instanceof Error ? err.message : 'Push provider network failure'
        };
      }
    }

    if (params.channel === 'email') {
      if (!this.isSmtpConfigured()) {
        return {
          configured: false,
          provider: 'unconfigured',
          accepted: false,
          status: 'skipped',
          failureReason: 'Email SMTP provider (SMTP_HOST, SMTP_USER) is not configured.'
        };
      }
      if (!params.recipientAddress || !params.recipientAddress.includes('@')) {
        return {
          configured: true,
          provider: 'smtp',
          accepted: false,
          status: 'skipped',
          failureReason: 'Recipient has no valid email address.'
        };
      }
      // Without nodemailer installed in runtime, queue honestly for relay unless webhook endpoint is configured
      const relayWebhook = process.env.EMAIL_RELAY_WEBHOOK_URL?.trim();
      if (!relayWebhook) {
        return {
          configured: true,
          provider: 'smtp',
          accepted: false,
          status: 'queued',
          failureReason: 'SMTP credentials present; attach SMTP transport relay or EMAIL_RELAY_WEBHOOK_URL for live outbound delivery.'
        };
      }
      try {
        const resp = await fetch(relayWebhook, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: params.recipientAddress,
            from: process.env.SMTP_FROM || process.env.SMTP_USER,
            subject: params.title,
            text: params.body
          })
        });
        if (!resp.ok) {
          return {
            configured: true,
            provider: 'smtp',
            accepted: false,
            status: 'failed',
            failureReason: `Email relay HTTP ${resp.status}`
          };
        }
        return { configured: true, provider: 'smtp', accepted: true, status: 'sent' };
      } catch (err) {
        return {
          configured: true,
          provider: 'smtp',
          accepted: false,
          status: 'failed',
          failureReason: err instanceof Error ? err.message : 'Email relay request failed'
        };
      }
    }

    if (params.channel === 'sms') {
      if (!this.isSmsConfigured()) {
        return {
          configured: false,
          provider: 'unconfigured',
          accepted: false,
          status: 'skipped',
          failureReason: 'SMS provider (SMS_PROVIDER_API_KEY) is not configured.'
        };
      }
      return {
        configured: true,
        provider: process.env.SMS_PROVIDER || 'sms_gateway',
        accepted: false,
        status: 'queued',
        failureReason: 'SMS API key detected; configure carrier endpoint handler for outbound dispatch.'
      };
    }

    // whatsapp
    if (!this.isWhatsAppConfigured()) {
      return {
        configured: false,
        provider: 'unconfigured',
        accepted: false,
        status: 'skipped',
        failureReason: 'WhatsApp Cloud API credentials are not configured.'
      };
    }
    if (!params.recipientAddress) {
      return {
        configured: true,
        provider: 'whatsapp_cloud_api',
        accepted: false,
        status: 'skipped',
        failureReason: 'Recipient has no phone number.'
      };
    }
    try {
      const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID!.trim();
      const token = process.env.WHATSAPP_CLOUD_API_TOKEN!.trim();
      const resp = await fetch(`https://graph.facebook.com/v18.0/${encodeURIComponent(phoneId)}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: params.recipientAddress.replace(/\D/g, ''),
          type: 'text',
          text: { body: `${params.title}\n\n${params.body}` }
        })
      });
      const json = (await resp.json().catch(() => ({}))) as { messages?: { id?: string }[]; error?: { message?: string } };
      if (!resp.ok) {
        return {
          configured: true,
          provider: 'whatsapp_cloud_api',
          accepted: false,
          status: 'failed',
          failureReason: json?.error?.message || `WhatsApp API HTTP ${resp.status}`
        };
      }
      return {
        configured: true,
        provider: 'whatsapp_cloud_api',
        accepted: true,
        status: 'sent',
        providerReference: json?.messages?.[0]?.id
      };
    } catch (err) {
      return {
        configured: true,
        provider: 'whatsapp_cloud_api',
        accepted: false,
        status: 'failed',
        failureReason: err instanceof Error ? err.message : 'WhatsApp API connection error'
      };
    }
  }
};

/**
 * ObjectStorageAdapter
 * Interface for S3 / GCS bucket media storage vs local server disk uploads.
 */
export const ObjectStorageAdapter = {
  isCloudBucketConfigured(): boolean {
    return Boolean(process.env.OBJECT_STORAGE_BUCKET && process.env.OBJECT_STORAGE_ENDPOINT);
  }
};

/**
 * Safe non-secret readiness checklist exposed only to authorized Admins.
 */
export function getIntegrationReadinessReport(): {
  items: IntegrationStatusItem[];
  securityNotice: string;
} {
  const hasSessionSecret = Boolean(
    process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
  );

  return {
    items: [
      {
        key: 'database',
        name: 'Central Persistence Store',
        category: 'database',
        configured: true,
        mode: 'foundation_local',
        requiredEnvVars: ['DATABASE_URL (optional upgrade for managed SQL/NoSQL cluster)'],
        notes: 'Atomic JSON store active for foundation; swap adapter cleanly for PostgreSQL/Firestore without changing client APIs.'
      },
      {
        key: 'session_signing',
        name: 'Session Token Signing (HMAC-SHA256)',
        category: 'auth',
        configured: hasSessionSecret,
        mode: hasSessionSecret ? 'live' : 'foundation_local',
        requiredEnvVars: ['SESSION_SECRET'],
        notes: hasSessionSecret
          ? 'Persistent environment SESSION_SECRET active.'
          : 'Using ephemeral per-boot CSPRNG secret; set a 32+ char SESSION_SECRET before multi-instance production.'
      },
      {
        key: 'payment_gateway',
        name: 'External Payment Gateway & Webhooks',
        category: 'payment',
        configured: PaymentGatewayAdapter.isConfigured(),
        mode: PaymentGatewayAdapter.isConfigured() ? 'live' : 'unconfigured',
        requiredEnvVars: [
          'PAYMENT_GATEWAY_PROVIDER',
          'PAYMENT_GATEWAY_KEY_ID',
          'PAYMENT_GATEWAY_KEY_SECRET',
          'PAYMENT_GATEWAY_WEBHOOK_SECRET'
        ],
        notes: PaymentGatewayAdapter.isConfigured()
          ? `External payment gateway (${PaymentGatewayAdapter.getProvider()}) credentials detected.`
          : 'Unconfigured: Paid enrollments remain Pending Verification until Finance Admin confirms payment or external gateway secrets are provided.'
      },
      {
        key: 'smtp_sms',
        name: 'Transactional Email (SMTP), Push & WhatsApp',
        category: 'notifications',
        configured:
          NotificationTransportAdapter.isSmtpConfigured() ||
          NotificationTransportAdapter.isSmsConfigured() ||
          NotificationTransportAdapter.isMobilePushConfigured() ||
          NotificationTransportAdapter.isWhatsAppConfigured(),
        mode:
          NotificationTransportAdapter.isSmtpConfigured() ||
          NotificationTransportAdapter.isMobilePushConfigured()
            ? 'live'
            : 'unconfigured',
        requiredEnvVars: [
          'SMTP_HOST',
          'SMTP_USER',
          'FCM_SERVER_KEY',
          'SMS_PROVIDER_API_KEY',
          'WHATSAPP_CLOUD_API_TOKEN'
        ],
        notes:
          NotificationTransportAdapter.isSmtpConfigured() || NotificationTransportAdapter.isMobilePushConfigured()
            ? 'One or more external notification channels configured.'
            : 'In-App & Web notifications active via central REST + SSE. Mobile Push (FCM), Email (SMTP), SMS, and WhatsApp remain unconfigured until secrets are set.'
      },
      {
        key: 'live_video',
        name: 'Live Class Provider Integration',
        category: 'live_class',
        configured: LiveClassProviderAdapter.isConfigured(),
        mode: LiveClassProviderAdapter.isConfigured() ? 'live' : 'foundation_local',
        requiredEnvVars: ['LIVE_MEET_PROVIDER', 'LIVE_MEET_API_KEY'],
        notes: 'Supports validated external meeting links; attach provider API credentials for automated room creation.'
      },
      {
        key: 'object_storage',
        name: 'Cloud Object Storage (PDFs & Videos)',
        category: 'storage',
        configured: ObjectStorageAdapter.isCloudBucketConfigured(),
        mode: ObjectStorageAdapter.isCloudBucketConfigured() ? 'live' : 'foundation_local',
        requiredEnvVars: ['OBJECT_STORAGE_BUCKET', 'OBJECT_STORAGE_ENDPOINT'],
        notes: 'Local server upload directory active with MIME & size checks; attach S3/GCS bucket for distributed CDN delivery.'
      }
    ],
    securityNotice:
      'Defense-in-depth foundation enabled (scrypt password hashing, HMAC-SHA256 Bearer tokens, RBAC, object ownership filters, rate limiting, input sanitization, and audit logs). Configure production secrets and TLS termination before public launch; no software system can guarantee 100% security.'
  };
}
