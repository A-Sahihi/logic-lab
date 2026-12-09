/**
 * Logic Lab - DC circuit data model
 * Stage 2: framework-neutral circuit representation.
 * Units: volts, amperes, ohms, farads; node IDs are arbitrary strings.
 */

export const DC_MODEL_VERSION = 1;

export function createCircuit() {
  return {
    version: DC_MODEL_VERSION,
    nodes: {},
    elements: [],
    grounds: [],
    metadata: { title: "Untitled DC circuit" }
  };
}

export function addNode(circuit, id, options = {}) {
  if (!circuit || !id) throw new TypeError("circuit and node id are required");
  if (!circuit.nodes[id]) {
    circuit.nodes[id] = {
      id: String(id),
      label: options.label ?? String(id),
      kind: options.kind ?? "electrical"
    };
  }
  return circuit.nodes[id];
}

function addElement(circuit, type, id, terminals, properties = {}) {
  if (!circuit || !id) throw new TypeError("circuit and element id are required");
  if (circuit.elements.some(item => item.id === id)) {
    throw new Error(`Duplicate element id: ${id}`);
  }
  terminals.forEach(nodeId => addNode(circuit, nodeId));
  const element = { id: String(id), type, terminals: terminals.map(String), ...properties };
  circuit.elements.push(element);
  return element;
}

export function addResistor(circuit, id, a, b, resistance, options = {}) {
  const value = Number(resistance);
  if (!(value > 0) || !Number.isFinite(value)) {
    throw new RangeError("Resistance must be a finite value greater than zero");
  }
  return addElement(circuit, "resistor", id, [a, b], {
    resistance: value,
    label: options.label ?? `${value} Ω`,
    tolerance: options.tolerance ?? 0
  });
}

export function addVoltageSource(circuit, id, positive, negative, voltage, options = {}) {
  const value = Number(voltage);
  if (!Number.isFinite(value)) throw new RangeError("Voltage must be finite");
  const limit = options.currentLimit == null ? Infinity : Number(options.currentLimit);
  if (!(limit > 0) || Number.isNaN(limit)) {
    throw new RangeError("Current limit must be greater than zero");
  }
  return addElement(circuit, "voltageSource", id, [positive, negative], {
    voltage: value,
    currentLimit: limit,
    enabled: options.enabled !== false,
    label: options.label ?? `${value} V source`,
    channel: options.channel ?? null,
    outputResistance: options.outputResistance ?? 1e-6
  });
}

export function addCurrentSource(circuit, id, positive, negative, current, options = {}) {
  const value = Number(current);
  if (!Number.isFinite(value)) throw new RangeError("Current must be finite");
  return addElement(circuit, "currentSource", id, [positive, negative], {
    current: value,
    enabled: options.enabled !== false,
    label: options.label ?? `${value} A source`
  });
}

export function addGround(circuit, nodeId, label = "GND") {
  addNode(circuit, nodeId);
  if (!circuit.grounds.some(item => item.nodeId === String(nodeId))) {
    circuit.grounds.push({ nodeId: String(nodeId), label });
  }
  return circuit.grounds.find(item => item.nodeId === String(nodeId));
}

export function removeElement(circuit, elementId) {
  const before = circuit.elements.length;
  circuit.elements = circuit.elements.filter(item => item.id !== elementId);
  return circuit.elements.length !== before;
}

export function validateCircuit(circuit) {
  const errors = [];
  if (!circuit || typeof circuit !== "object") return ["Circuit must be an object"];
  if (!Array.isArray(circuit.elements)) errors.push("elements must be an array");
  if (!circuit.nodes || typeof circuit.nodes !== "object") errors.push("nodes must be an object");
  if (!Array.isArray(circuit.grounds)) errors.push("grounds must be an array");
  if (errors.length) return errors;

  const ids = new Set();
  for (const element of circuit.elements) {
    if (!element.id || ids.has(element.id)) errors.push(`Invalid or duplicate element id: ${element.id}`);
    ids.add(element.id);
    if (!Array.isArray(element.terminals) || element.terminals.length !== 2) {
      errors.push(`Element ${element.id} must have exactly two terminals`);
      continue;
    }
    for (const nodeId of element.terminals) {
      if (!circuit.nodes[nodeId]) errors.push(`Element ${element.id} references unknown node ${nodeId}`);
    }
    if (element.type === "resistor" &&
        (!(Number(element.resistance) > 0) || !Number.isFinite(Number(element.resistance)))) {
      errors.push(`Element ${element.id} has invalid resistance`);
    }
    if (element.type === "voltageSource" && !Number.isFinite(Number(element.voltage))) {
      errors.push(`Element ${element.id} has invalid voltage`);
    }
    if (element.type === "currentSource" && !Number.isFinite(Number(element.current))) {
      errors.push(`Element ${element.id} has invalid current`);
    }
    if (!["resistor", "voltageSource", "currentSource"].includes(element.type)) {
      errors.push(`Unsupported element type on ${element.id}: ${element.type}`);
    }
  }
  for (const ground of circuit.grounds) {
    if (!circuit.nodes[ground.nodeId]) errors.push(`Ground references unknown node ${ground.nodeId}`);
  }
  return errors;
}

export function cloneCircuit(circuit) {
  return JSON.parse(JSON.stringify(circuit));
}
