export function getAdminRegistrationEmails(configuredEmails = process.env.ADMIN_REGISTRATION_EMAILS) {
  return new Set(
    (configuredEmails ?? "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
}