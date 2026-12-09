# Backend production environment

Configure these values in **Elastic Beanstalk → Configuration → Updates,
monitoring, and logging → Environment properties**. Do not put real values in
this file, source control, or a ZIP archive.

## Required

| Variable | Purpose |
| --- | --- |
| `DB_URL` | JDBC URL for the production MySQL database |
| `DB_USER` | Database user with access to the application database |
| `DB_PASS` | Database password |
| `JWT_SECRET` | Random secret of at least 64 characters |
| `RAZORPAY_KEY_ID` | Razorpay key ID for the selected environment |
| `RAZORPAY_KEY_SECRET` | Private Razorpay secret |
| `ALLOWED_ORIGINS` | Comma-separated frontend origins |
| `FRONTEND_URL` | Public frontend URL, used for links in email |

Generate a JWT secret with a password manager or a cryptographically secure
random generator. Never reuse the example or development secret.

## Email (if enabled)

| Variable | Purpose |
| --- | --- |
| `MAIL_HOST` | SMTP hostname |
| `MAIL_PORT` | SMTP port (typically `587`) |
| `MAIL_USERNAME` | SMTP account |
| `MAIL_PASSWORD` | SMTP password |
| `MAIL_STARTTLS_ENABLE` | Enable STARTTLS (typically `true`) |
| `MAIL_SSL_ENABLE` | Enable implicit TLS (typically `false` on port 587) |

## Optional integrations

Set each integration's enable flag explicitly. Shipping, SMS, and messaging
integrations require valid service credentials and account-specific settings.

- Shiprocket: `SHIPROCKET_ENABLED`, `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD`
- Delhivery: `DELHIVERY_ENABLED`, `DELHIVERY_API_TOKEN`,
  `DELHIVERY_CLIENT_NAME`, `DELHIVERY_PICKUP_LOCATION`,
  `DELHIVERY_PICKUP_PINCODE`
- WhatsApp: `WHATSAPP_ENABLED`, `WHATSAPP_API_URL`, `WHATSAPP_API_KEY`,
  `WHATSAPP_ADMIN_NUMBERS`
- MSG91: `MSG91_ENABLED`, `MSG91_AUTH_KEY` and the required flow/template IDs
- Razorpay webhooks: `RAZORPAY_WEBHOOK_SECRET`
- First-run admin bootstrap: `ADMIN_EMAIL`, `ADMIN_INITIAL_PASSWORD`

Use a unique initial admin password and change it after the first login. The
application does not need an admin bootstrap password after the account exists.

## AWS and database

- Attach an IAM instance profile with least-privilege access to the required S3
  bucket. Prefer this to static AWS access keys.
- Set `AWS_S3_BUCKET` and `AWS_S3_REGION` if using non-default values.
- Restrict the database to the Elastic Beanstalk environment and configure
  automated backups before production use.
- Configure and verify the database, payment, email, and enabled integrations
  before routing production traffic to a new deployment.
