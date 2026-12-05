/* The owner approved this statement for the production portal. The portal shows its HIPAA label only
   inside the signed-in portal of a practice whose attestation is recorded and whose live intake is on
   (showHipaaLabel in the portal code), so the public wording is scoped to that setup. It says nothing
   about the stand sign, public forms or marketing services. The homepage portal section, portal tour,
   healthcare industry pages and FAQ share this wording. */
window.OWC_CONFIG = {
  hipaaConfirmed: true,
  hipaaText: 'HIPAA-compliant portal software for healthcare practices that have their attestation recorded and live intake turned on. This covers the signed-in portal only.'
};
