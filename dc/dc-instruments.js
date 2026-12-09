/** Logic Lab DC instruments: range definitions and 3½-digit LCD formatting. */
export const DC_METER_MODE_OPTIONS = [
  { value: "DCV", label: "DCV · ولتاژ مستقیم" },
  { value: "ACV", label: "ACV · ولتاژ متناوب (نمایش صفر)" },
  { value: "DCA", label: "DCA · جریان مستقیم" },
  { value: "OHM", label: "Ω · مقاومت" },
  { value: "OFF", label: "خاموش" }
];

export const DC_METER_RANGES = {
  DCV: [
    { value: "200mV", fullScale: 199.9, factor: 1000, decimals: 1, unit: "mV", multiplier: 1000 },
    { value: "2V", fullScale: 2, factor: 1, decimals: 3, unit: "V", multiplier: 1 },
    { value: "20V", fullScale: 20, factor: 1, decimals: 2, unit: "V", multiplier: 1 },
    { value: "200V", fullScale: 200, factor: 1, decimals: 1, unit: "V", multiplier: 1 }
  ],
  ACV: [
    { value: "200V", fullScale: 200, factor: 1, decimals: 1, unit: "V", multiplier: 1 }
  ],
  DCA: [
    { value: "200uA", fullScale: 199.9, factor: 1e6, decimals: 1, unit: "µA", multiplier: 1e6 },
    { value: "2mA", fullScale: 1.999, factor: 1000, decimals: 3, unit: "mA", multiplier: 1000 },
    { value: "20mA", fullScale: 19.99, factor: 1000, decimals: 2, unit: "mA", multiplier: 1000 },
    { value: "200mA", fullScale: 199.9, factor: 1000, decimals: 1, unit: "mA", multiplier: 1000 },
    { value: "10A", fullScale: 9.99, factor: 1, decimals: 2, unit: "A", multiplier: 1 }
  ],
  OHM: [
    { value: "200Ω", fullScale: 199.9, factor: 1, decimals: 1, unit: "Ω", multiplier: 1 },
    { value: "2kΩ", fullScale: 1.999, factor: 0.001, decimals: 2, unit: "kΩ", multiplier: 0.001 },
    { value: "20kΩ", fullScale: 19.99, factor: 0.001, decimals: 2, unit: "kΩ", multiplier: 0.001 },
    { value: "200kΩ", fullScale: 199.9, factor: 0.001, decimals: 1, unit: "kΩ", multiplier: 0.001 },
    { value: "2MΩ", fullScale: 1.999, factor: 1e-6, decimals: 2, unit: "MΩ", multiplier: 1e-6 }
  ]
};

export function dcMeterRange(mode, rangeValue) {
  return (DC_METER_RANGES[mode] || []).find(item => item.value === rangeValue) || null;
}

export function dcMeterJackForRange(rangeValue) {
  return rangeValue === "10A" ? "a10" : "ma";
}

export function dcMeterFormat(value, mode, rangeValue) {
  const range = dcMeterRange(mode, rangeValue);
  if (!range || Number.isNaN(value)) return { display: "Err", unit: "", overrange: false };
  if (value === Infinity || value === -Infinity) return { display: "1.", unit: range.unit, overrange: true };
  const scaled = value * range.factor;
  if (Math.abs(scaled) > range.fullScale + Math.max(1e-12, range.fullScale * 1e-9)) {
    return { display: "1.", unit: range.unit, overrange: true };
  }
  const rounded = Number(scaled.toFixed(range.decimals));
  const sign = rounded < 0 ? "-" : "";
  const display = sign + Math.abs(rounded).toFixed(range.decimals);
  return { display, unit: range.unit, overrange: false };
}
