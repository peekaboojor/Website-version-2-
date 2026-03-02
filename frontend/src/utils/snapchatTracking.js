const normalizeText = (value) => String(value || '').trim();

const normalizePhone = (value) => normalizeText(value).replace(/\s+/g, '');

const sha256Hex = async (value) => {
  const normalized = normalizeText(value).toLowerCase();
  if (!normalized || !window?.crypto?.subtle) {
    return '';
  }

  const data = new TextEncoder().encode(normalized);
  const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
};

export const trackStartCheckout = async ({
  price,
  currency = 'JOD',
  itemIds = [],
  itemCategory,
  numberItems,
  user
}) => {
  if (typeof window === 'undefined' || typeof window.snaptr !== 'function') {
    return;
  }

  const userEmail = normalizeText(user?.email);
  const userPhone = normalizePhone(user?.phone);

  const payload = {
    price: Number(price) || 0,
    currency,
    item_ids: itemIds.filter(Boolean).map(String),
    item_category: itemCategory || undefined,
    number_items: Number(numberItems) || itemIds.length || 1,
    payment_info_available: 1,
    uuid_c1: user?.id || user?._id || undefined,
    user_email: userEmail || undefined,
    user_phone_number: userPhone || undefined
  };

  const [hashedEmail, hashedPhone] = await Promise.all([
    sha256Hex(userEmail),
    sha256Hex(userPhone)
  ]);

  if (hashedEmail) payload.user_hashed_email = hashedEmail;
  if (hashedPhone) payload.user_hashed_phone_number = hashedPhone;

  window.snaptr('track', 'START_CHECKOUT', payload);
};
