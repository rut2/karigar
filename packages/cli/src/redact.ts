const SECRET_PATTERNS = [/sk-[A-Za-z0-9]+/g, /ghp_[A-Za-z0-9]+/g, /xoxb-[A-Za-z0-9-]+/g, /AKIA[0-9A-Z]{16}/g];

export function redact(text: string, secrets: readonly string[] = []): string {
  let redacted = text;
  for (const secret of secrets) {
    if (secret.length >= 8) redacted = redacted.split(secret).join("[redacted]");
  }
  for (const pattern of SECRET_PATTERNS) redacted = redacted.replace(pattern, "[redacted]");
  return redacted;
}
