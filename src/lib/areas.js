// Separa clínica y spa según el tipo de centro. No borra datos: solo no muestra lo ajeno.
export function esAreaSpa(nombre) {
  const n = String(nombre || "").toLowerCase();
  if (/dermatolog|odontolog|cirug|cirujan|medicina est/.test(n)) return false;
  return /\bspa\b|est[eé]tic|cosm|lash|pesta|ceja|uñas|manicur|pedicur|depil|masaje|masoterap|facial|micropigm|maquill|barber|peluqu|zonas h/.test(n);
}

export const esCentroSpa = (centro) => /spa|est[eé]tica/i.test(centro?.tipo || "");

export function porCentro(lista, centro, campo) {
  if (!centro) return lista;
  const spa = esCentroSpa(centro);
  return lista.filter((x) => esAreaSpa(x[campo]) === spa);
}
