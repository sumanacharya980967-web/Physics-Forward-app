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
  mode: 'gateway_webhook' | 'unconfigured';
  reason?: string;
}

/**
 * PaymentGatewayAdapter
 * Clean interface for Razorpay / Stripe style external payment providers.
 * Raw card/CVV numbers must never be transmitted to or persisted by this server.
 */
export const PaymentGatewayAdapter = {
  isConfigured(): boolean {
    return Boolean(
      process.env.PAYMENT_GATEWAY_KEY_ID &&
        process.env.PAYMENT_GATEWAY_KEY_SECRET
    );
  },

  hasWebhookSecret(): boolean {
    return Boolean(process.env.PAYMENT_GATEWAY_WEBHOOK_SECRET);
  },

  verifyWebhookSignature(rawPayload: string, providedSignature?: string): PaymentVerificationResult {
    const secret = process.env.PAYMENT_GATEWAY_WEBHOOK_SECRET;
    if (!secret) {
      return {
        verified: false,
        mode: 'unconfigured',
        reason: 'PAYMENT_GATEWAY_WEBHOOK_SECRET is not configured in environment variables.'
      };
    }
    if (!providedSignature) {
      return {
        verified: false,
        mode: 'gateway_webhook',
        reason: 'Missing webhook signature header.'
      };
    }
    try {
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
          reason: 'Webhook HMAC signature mismatch.'
        };
      }
      return { verified: true, mode: 'gateway_webhook' };
    } catch {
      return { verified: false, mode: 'gateway_webhook', reason: 'Signature verification error.' };
    }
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

/**
 * NotificationTransportAdapter
 * Interface for SMTP transactional emails and SMS OTP delivery.
 */
export const NotificationTransportAdapter = {
  isSmtpConfigured(): boolean {
    return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);
  },

  isSmsConfigured(): boolean {
    return Boolean(process.env.SMS_PROVIDER_API_KEY);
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
          'PAYMENT_GATEWAY_KEY_ID',
          'PAYMENT_GATEWAY_KEY_SECRET',
          'PAYMENT_GATEWAY_WEBHOOK_SECRET'
        ],
        notes: PaymentGatewayAdapter.isConfigured()
          ? 'External payment gateway credentials detected.'
          : 'Unconfigured: Paid enrollments are recorded as Pending Verification orders for Finance Admin approval rather than faking live card captures.'
      },
      {
        key: 'smtp_sms',
        name: 'Transactional Email (SMTP) & SMS OTP',
        category: 'notifications',
        configured:
          NotificationTransportAdapter.isSmtpConfigured() ||
          NotificationTransportAdapter.isSmsConfigured(),
        mode: NotificationTransportAdapter.isSmtpConfigured() ? 'live' : 'unconfigured',
        requiredEnvVars: ['SMTP_HOST', 'SMTP_USER', 'SMS_PROVIDER_API_KEY'],
        notes: NotificationTransportAdapter.isSmtpConfigured()
          ? 'SMTP transport configured.'
          : 'Unconfigured: Password reset and Admin MFA challenges operate cleanly via server-stored OTP verification without claiming live SMS/email dispatch.'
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
