/* The owner approved this statement for the production portal. The portal shows its HIPAA label only for a
   non-demo practice with a recorded attestation and live intake (showHipaaLabel in server/referral/config.ts),
   so the public wording names that condition. It says nothing about the stand sign, public forms or marketing
   services. The homepage portal section, portal tour, healthcare industry pages and FAQ share this wording.
   December 6, 2026: the owner asked for a short "HIPAA compliant" badge beside Client Portal in every page header.
   It sits next to the portal link, so it speaks for the portal software only. hipaaConfirmed: false hides the
   badge and the statement everywhere at once. */
window.OWC_CONFIG = {
  hipaaConfirmed: true,
  hipaaText: 'HIPAA-compliant portal software for practices with verified live intake.',
  hipaaBadge: 'HIPAA compliant'
};
