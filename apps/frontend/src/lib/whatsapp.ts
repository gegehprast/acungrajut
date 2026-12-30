/** Numbers are stored as digits with the country code: 62812... */
export const whatsappLink = (phone: string, text = "") =>
  `https://wa.me/${phone}${text && `?text=${encodeURIComponent(text)}`}`

/** 0812... for Indonesian numbers, +65... for others */
export const formatPhone = (phone: string) =>
  phone && (phone.startsWith("62") ? `0${phone.slice(2)}` : `+${phone}`)
