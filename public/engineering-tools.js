'use strict';

const motorConductorResistance = [
  { areaMm2: 1.5, ohmsPerKm: 12.1 },
  { areaMm2: 2.5, ohmsPerKm: 7.41 },
  { areaMm2: 4, ohmsPerKm: 4.61 },
  { areaMm2: 6, ohmsPerKm: 3.08 },
  { areaMm2: 10, ohmsPerKm: 1.83 },
  { areaMm2: 16, ohmsPerKm: 1.15 },
  { areaMm2: 25, ohmsPerKm: 0.727 },
  { areaMm2: 35, ohmsPerKm: 0.524 },
  { areaMm2: 50, ohmsPerKm: 0.387 },
  { areaMm2: 70, ohmsPerKm: 0.268 },
  { areaMm2: 95, ohmsPerKm: 0.193 },
  { areaMm2: 120, ohmsPerKm: 0.153 },
  { areaMm2: 150, ohmsPerKm: 0.124 },
  { areaMm2: 185, ohmsPerKm: 0.0991 },
  { areaMm2: 240, ohmsPerKm: 0.0754 }
];

const motorBreakerReferences = [6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500];

function calculateMotorEstimate(input) {
  const { powerKw, voltageV, phase, lengthM, powerFactor, efficiency } = input;
  const numericInputs = [powerKw, voltageV, lengthM, powerFactor, efficiency];

  if (numericInputs.some(value => !Number.isFinite(value))) {
    throw new TypeError('Enter numeric values for all motor inputs.');
  }
  if (powerKw < 0.1 || powerKw > 1000) {
    throw new RangeError('Motor output must be between 0.1 and 1000 kW.');
  }
  if (voltageV < 110 || voltageV > 1000) {
    throw new RangeError('Supply voltage must be between 110 and 1000 V.');
  }
  if (lengthM < 1 || lengthM > 1000) {
    throw new RangeError('One-way cable length must be between 1 and 1000 m.');
  }
  if (powerFactor < 0.1 || powerFactor > 1 || efficiency < 0.1 || efficiency > 1) {
    throw new RangeError('Power factor and efficiency must be between 0.1 and 1.');
  }
  if (phase !== 'single' && phase !== 'three') {
    throw new RangeError('Choose single-phase or three-phase power.');
  }

  const phaseMultiplier = phase === 'three' ? Math.sqrt(3) : 1;
  const fullLoadCurrentA = (powerKw * 1000) / (phaseMultiplier * voltageV * powerFactor * efficiency);
  const targetDropV = voltageV * 0.03;
  const conductor = motorConductorResistance.find(candidate => {
    const circuitMultiplier = phase === 'three' ? Math.sqrt(3) : 2;
    const voltageDropV = circuitMultiplier * fullLoadCurrentA * (lengthM / 1000) * candidate.ohmsPerKm * powerFactor;
    return voltageDropV <= targetDropV;
  });
  const referenceBreakerA = motorBreakerReferences.find(size => size >= fullLoadCurrentA * 1.25) || null;

  return {
    fullLoadCurrentA,
    conductorAreaMm2: conductor ? conductor.areaMm2 : null,
    voltageDropPercent: conductor
      ? ((phase === 'three' ? Math.sqrt(3) : 2) * fullLoadCurrentA * (lengthM / 1000) *
        conductor.ohmsPerKm * powerFactor / voltageV) * 100
      : null,
    referenceBreakerA
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { calculateMotorEstimate };
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  window.calculateMotorEstimate = calculateMotorEstimate;

  const form = document.getElementById('motorEstimatorForm');
  const result = document.getElementById('motorEstimatorResult');
  const error = document.getElementById('motorEstimatorError');

  if (form && result && error) {
    const fields = {
      powerKw: form.elements.namedItem('powerKw'),
      voltageV: form.elements.namedItem('voltageV'),
      phase: form.elements.namedItem('phase'),
      lengthM: form.elements.namedItem('lengthM'),
      powerFactor: form.elements.namedItem('powerFactor'),
      efficiency: form.elements.namedItem('efficiency')
    };

    const renderEstimate = () => {
      error.textContent = '';
      error.hidden = true;
      result.hidden = true;

      try {
        const estimate = calculateMotorEstimate({
          powerKw: Number(fields.powerKw.value),
          voltageV: Number(fields.voltageV.value),
          phase: fields.phase.value,
          lengthM: Number(fields.lengthM.value),
          powerFactor: Number(fields.powerFactor.value),
          efficiency: Number(fields.efficiency.value)
        });
        document.getElementById('motorCurrentResult').textContent = `${estimate.fullLoadCurrentA.toFixed(1)} A`;
        document.getElementById('motorCableResult').textContent = estimate.conductorAreaMm2
          ? `${estimate.conductorAreaMm2} mm² copper (voltage-drop screen only)`
          : 'No listed size met the 3% voltage-drop screen; request an engineering review.';
        document.getElementById('motorDropResult').textContent = estimate.voltageDropPercent === null
          ? 'Not available'
          : `${estimate.voltageDropPercent.toFixed(2)}%`;
        document.getElementById('motorBreakerResult').textContent = estimate.referenceBreakerA
          ? `${estimate.referenceBreakerA} A reference only`
          : 'Outside the listed range; request an engineering review.';
        result.hidden = false;
      } catch (estimateError) {
        if (!(estimateError instanceof TypeError) && !(estimateError instanceof RangeError)) {
          throw estimateError;
        }
        error.textContent = estimateError.message;
        error.hidden = false;
      }
    };

    form.addEventListener('submit', event => {
      event.preventDefault();
      renderEstimate();
    });
    form.addEventListener('input', renderEstimate);
    form.addEventListener('change', renderEstimate);
    renderEstimate();
  }
}
