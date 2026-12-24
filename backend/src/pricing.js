// Cena boravka se računa na serveru iz cena sačuvanih u bazi (A06, A08).
// Pravila su ista kao u kalendaru: specijalni period, pa mesec, pa osnovna cena.

const DEFAULT_PRICE = 50; // isto kao u aplikaciji kad cena nije uneta

const dayKey = (dayMonth) => {
  const [day, month] = dayMonth.split(".").map(Number);
  return (month - 1) * 100 + day;
};

function priceForDate(apartment, date) {
  const rules = apartment.price_rules || {};
  const month = date.getUTCMonth();
  const current = month * 100 + date.getUTCDate();

  for (const range of rules.specialRanges || []) {
    if (!range.from || !range.to || !range.price) continue;
    const start = dayKey(range.from);
    const end = dayKey(range.to);
    const inside =
      start > end
        ? current >= start || current <= end // preko Nove godine
        : current >= start && current <= end;
    if (inside) return Number(range.price);
  }

  return Number(
    rules.monthlyPrices?.[month] ??
      (rules.basePrice || apartment.price_per_night || DEFAULT_PRICE)
  );
}

function calculateTotal(apartment, startDate, endDate) {
  let cents = 0;
  const end = Date.parse(endDate);
  for (let t = Date.parse(startDate); t < end; t += 864e5) {
    cents += Math.round(priceForDate(apartment, new Date(t)) * 100);
  }
  return cents / 100;
}

module.exports = { calculateTotal };
