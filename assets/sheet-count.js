// A local paper estimate. No contact details, photos or network requests.
const estimator = document.querySelector('[data-sheet-count]');
const amount = estimator.querySelector('input');
const layout = estimator.querySelector('select');
const result = estimator.querySelector('output');
const names = estimator.dataset.sheetCount.split(' ');

function updateEstimate() {
  if (!amount.validity.valid) {
    result.textContent = amount.max
      ? 'Enter a whole number from 1 to ' + amount.max + '.'
      : 'Enter a positive whole number.';
    return;
  }
  const count = amount.valueAsNumber;
  const capacity = Number(layout.value);
  if (!Number.isSafeInteger(count)) {
    result.textContent = 'Enter a smaller number.';
    return;
  }
  const sheets = Math.ceil(count / capacity);
  const used = count % capacity || capacity;
  result.textContent = sheets + ' ' + (sheets === 1 ? names[0] : names[1]) +
    ' · ' + used + ' of ' + capacity + ' spaces used on the last ' + names[0];
}
amount.addEventListener('input', updateEstimate);
layout.addEventListener('change', updateEstimate);
window.addEventListener('pageshow', updateEstimate);
updateEstimate();
estimator.hidden = false;
document.querySelector('.example dl').hidden = true;
