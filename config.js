// Buzón de aportes. Los mensajes llegan en privado y no se publican en el sitio.
// Para activarlo con un Formulario de Google: completar formAction y los ids "entry.NNN" de cada campo.
window.FEEDBACK_CONFIG = {
  provider: null, // "google-form" cuando esté configurado
  formAction: "", // https://docs.google.com/forms/d/e/<ID>/formResponse
  fields: { name: "", contact: "", person: "", message: "" }
};
