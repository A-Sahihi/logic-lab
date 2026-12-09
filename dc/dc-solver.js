/**
 * Logic Lab - DC Modified Nodal Analysis solver
 * Supports resistors, independent voltage sources, current sources,
 * source current limiting, per-component reference selection and floating diagnostics.
 */

import { validateCircuit } from "./dc-model.js";

const DEFAULTS = {
  gmin: 1e-12,
  pivotTolerance: 1e-14,
  maxCurrentLimitIterations: 8,
  currentLimitTolerance: 1e-9
};

function connectedComponents(circuit) {
  const adjacency = new Map(Object.keys(circuit.nodes).map(id => [id, new Set()]));
  for (const element of circuit.elements) {
    if (element.enabled === false) continue;
    const [a, b] = element.terminals;
    adjacency.get(a)?.add(b);
    adjacency.get(b)?.add(a);
  }
  const seen = new Set();
  const components = [];
  for (const start of adjacency.keys()) {
    if (seen.has(start)) continue;
    const stack = [start], nodes = [];
    seen.add(start);
    while (stack.length) {
      const node = stack.pop();
      nodes.push(node);
      for (const next of adjacency.get(node) || []) {
        if (!seen.has(next)) {
          seen.add(next);
          stack.push(next);
        }
      }
    }
    components.push(nodes);
  }
  return components;
}

function chooseReference(nodes, circuit, elements) {
  const grounds = circuit.grounds.map(item => item.nodeId);
  const grounded = nodes.find(id => grounds.includes(id));
  if (grounded) return { nodeId: grounded, reason: "ground" };

  const negativeSource = elements.find(element =>
    element.type === "voltageSource" &&
    element.enabled !== false &&
    nodes.includes(element.terminals[1])
  );
  if (negativeSource) {
    return { nodeId: negativeSource.terminals[1], reason: "negative-source-terminal" };
  }
  return { nodeId: [...nodes].sort()[0], reason: "local-floating-reference" };
}

function gaussianElimination(matrix, vector, tolerance) {
  const n = vector.length;
  const a = matrix.map((row, i) => [...row, vector[i]]);
  let minPivot = Infinity;
  let maxPivot = 0;

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let pivotAbs = Math.abs(a[col][col]);
    for (let row = col + 1; row < n; row++) {
      const candidate = Math.abs(a[row][col]);
      if (candidate > pivotAbs) {
        pivotAbs = candidate;
        pivotRow = row;
      }
    }
    if (pivotAbs < tolerance) {
      throw new Error(`Singular or ill-conditioned MNA matrix at column ${col}`);
    }
    if (pivotRow !== col) [a[col], a[pivotRow]] = [a[pivotRow], a[col]];
    const pivot = a[col][col];
    minPivot = Math.min(minPivot, Math.abs(pivot));
    maxPivot = Math.max(maxPivot, Math.abs(pivot));

    for (let row = col + 1; row < n; row++) {
      const factor = a[row][col] / pivot;
      if (factor === 0) continue;
      a[row][col] = 0;
      for (let k = col + 1; k <= n; k++) a[row][k] -= factor * a[col][k];
    }
  }

  const solution = new Array(n).fill(0);
  for (let row = n - 1; row >= 0; row--) {
    let rhs = a[row][n];
    for (let col = row + 1; col < n; col++) rhs -= a[row][col] * solution[col];
    solution[row] = rhs / a[row][row];
    if (!Number.isFinite(solution[row])) throw new Error("Non-finite solution produced");
  }
  return { solution, pivotRatio: maxPivot / Math.max(minPivot, Number.MIN_VALUE) };
}

function stampConductance(G, index, a, b, conductance) {
  const ia = index.get(a), ib = index.get(b);
  if (ia !== undefined) G[ia][ia] += conductance;
  if (ib !== undefined) G[ib][ib] += conductance;
  if (ia !== undefined && ib !== undefined) {
    G[ia][ib] -= conductance;
    G[ib][ia] -= conductance;
  }
}

function stampCurrent(rhs, index, positive, negative, current) {
  const ip = index.get(positive), ineg = index.get(negative);
  if (ip !== undefined) rhs[ip] += current;
  if (ineg !== undefined) rhs[ineg] -= current;
}

function solveComponent(circuit, nodes, elements, options, limitedSources) {
  const reference = chooseReference(nodes, circuit, elements);
  const unknownNodes = nodes.filter(id => id !== reference.nodeId);
  const nodeIndex = new Map(unknownNodes.map((id, i) => [id, i]));
  const voltageSources = elements.filter(element =>
    element.type === "voltageSource" && element.enabled !== false &&
    !limitedSources.has(element.id)
  );
  const n = unknownNodes.length + voltageSources.length;
  const matrix = Array.from({ length: n }, () => new Array(n).fill(0));
  const rhs = new Array(n).fill(0);
  const sourceIndex = new Map(voltageSources.map((source, i) =>
    [source.id, unknownNodes.length + i]
  ));

  // GMIN is only a numerical leakage aid. Floating status is diagnosed separately.
  for (const nodeId of unknownNodes) {
    const i = nodeIndex.get(nodeId);
    matrix[i][i] += options.gmin;
  }

  for (const element of elements) {
    if (element.enabled === false) continue;
    const [a, b] = element.terminals;
    if (element.type === "resistor") {
      stampConductance(matrix, nodeIndex, a, b, 1 / Number(element.resistance));
    } else if (element.type === "currentSource") {
      stampCurrent(rhs, nodeIndex, a, b, Number(element.current));
    } else if (element.type === "voltageSource" && limitedSources.has(element.id)) {
      const limit = Number(element.currentLimit);
      const sign = limitedSources.get(element.id);
      // A current-limited source behaves as a current source with a tiny output
      // conductance, allowing its terminal voltage to fall under overload.
      stampCurrent(rhs, nodeIndex, a, b, limit * sign);
      const rout = Math.max(Number(element.outputResistance) || 1e9, 1e6);
      stampConductance(matrix, nodeIndex, a, b, 1 / rout);
    }
  }

  for (const source of voltageSources) {
    const [positive, negative] = source.terminals;
    const k = sourceIndex.get(source.id);
    const ip = nodeIndex.get(positive), ineg = nodeIndex.get(negative);
    if (ip !== undefined) {
      matrix[ip][k] += 1;
      matrix[k][ip] += 1;
    }
    if (ineg !== undefined) {
      matrix[ineg][k] -= 1;
      matrix[k][ineg] -= 1;
    }
    rhs[k] = Number(source.voltage);
  }

  if (n === 0) {
    return {
      voltages: { [reference.nodeId]: 0 },
      sourceCurrents: {},
      reference,
      pivotRatio: 1
    };
  }

  const solved = gaussianElimination(matrix, rhs, options.pivotTolerance);
  const voltages = { [reference.nodeId]: 0 };
  unknownNodes.forEach((nodeId, i) => { voltages[nodeId] = solved.solution[i]; });
  const sourceCurrents = {};
  for (const source of voltageSources) {
    // Positive current is defined from the source's + terminal to its - terminal.
    sourceCurrents[source.id] = solved.solution[sourceIndex.get(source.id)];
  }
  for (const source of elements.filter(e =>
    e.type === "voltageSource" && limitedSources.has(e.id)
  )) {
    sourceCurrents[source.id] = -Number(source.currentLimit) * limitedSources.get(source.id);
  }
  return { voltages, sourceCurrents, reference, pivotRatio: solved.pivotRatio };
}

function calculateElementResults(elements, voltages, sourceCurrents, limitedSources) {
  const results = {};
  for (const element of elements) {
    if (element.enabled === false) {
      results[element.id] = { enabled: false, voltage: 0, current: 0, power: 0 };
      continue;
    }
    const [a, b] = element.terminals;
    const voltage = (voltages[a] ?? 0) - (voltages[b] ?? 0);
    let current = 0;
    if (element.type === "resistor") current = voltage / Number(element.resistance);
    if (element.type === "currentSource") current = Number(element.current);
    if (element.type === "voltageSource") current = sourceCurrents[element.id] ?? 0;
    results[element.id] = {
      enabled: true,
      voltage,
      current,
      power: voltage * current,
      currentLimited: limitedSources.has(element.id)
    };
  }
  return results;
}

export function solveDC(circuit, userOptions = {}) {
  const options = { ...DEFAULTS, ...userOptions };
  const errors = validateCircuit(circuit);
  if (errors.length) {
    return { ok: false, errors, nodes: {}, elements: {}, components: [], warnings: [] };
  }

  const components = connectedComponents(circuit);
  const limitedSources = new Map();
  let componentSolutions = [];
  let converged = false;

  for (let iteration = 0; iteration <= options.maxCurrentLimitIterations; iteration++) {
    componentSolutions = [];
    for (const nodeIds of components) {
      const nodeSet = new Set(nodeIds);
      const elements = circuit.elements.filter(element =>
        element.terminals.every(id => nodeSet.has(id))
      );
      try {
        const solution = solveComponent(circuit, nodeIds, elements, options, limitedSources);
        componentSolutions.push({ nodeIds, elements, ...solution });
      } catch (error) {
        return {
          ok: false,
          errors: [error.message],
          nodes: {},
          elements: {},
          components: [],
          warnings: []
        };
      }
    }

    let changed = false;
    for (const component of componentSolutions) {
      for (const source of component.elements) {
        if (source.type !== "voltageSource" || source.enabled === false ||
            limitedSources.has(source.id) || !Number.isFinite(Number(source.currentLimit))) continue;
        const sourceCurrent = component.sourceCurrents[source.id] ?? 0;
        const delivered = -sourceCurrent;
        const limit = Number(source.currentLimit);
        if (delivered > limit + options.currentLimitTolerance) {
          limitedSources.set(source.id, 1);
          changed = true;
        } else if (delivered < -limit - options.currentLimitTolerance) {
          limitedSources.set(source.id, -1);
          changed = true;
        }
      }
    }
    if (!changed) {
      converged = true;
      break;
    }
  }

  const nodeVoltages = {};
  const componentReports = [];
  const allElements = {};
  const warnings = [];

  for (const component of componentSolutions) {
    Object.assign(nodeVoltages, component.voltages);
    const isGrounded = component.nodeIds.some(id =>
      circuit.grounds.some(ground => ground.nodeId === id)
    );
    const floating = !isGrounded;
    const elementResults = calculateElementResults(
      component.elements, component.voltages, component.sourceCurrents, limitedSources
    );
    Object.assign(allElements, elementResults);
    componentReports.push({
      nodes: component.nodeIds,
      referenceNode: component.reference.nodeId,
      referenceReason: component.reference.reason,
      grounded: isGrounded,
      floating,
      status: floating ? "floating" : "grounded",
      pivotRatio: component.pivotRatio
    });
    if (floating) {
      warnings.push({
        code: "FLOATING_COMPONENT",
        message: `Floating component referenced locally at node ${component.reference.nodeId}`,
        nodes: component.nodeIds
      });
    }
  }

  for (const [sourceId] of limitedSources) {
    warnings.push({
      code: "SOURCE_CURRENT_LIMIT",
      message: `Current limit active on source ${sourceId}`,
      elementId: sourceId
    });
  }
  if (!converged) {
    warnings.push({
      code: "CURRENT_LIMIT_ITERATION_LIMIT",
      message: "Current-limit active-set iteration reached its configured limit"
    });
  }

  return {
    ok: true,
    nodes: nodeVoltages,
    elements: allElements,
    components: componentReports,
    warnings,
    diagnostics: {
      floatingComponentCount: componentReports.filter(item => item.floating).length,
      currentLimitedSources: [...limitedSources.keys()],
      currentLimitConverged: converged
    }
  };
}

export function solveLinearSystem(matrix, vector, tolerance = DEFAULTS.pivotTolerance) {
  if (!Array.isArray(matrix) || matrix.length !== vector.length ||
      matrix.some(row => !Array.isArray(row) || row.length !== vector.length)) {
    throw new TypeError("Expected a square matrix matching the vector length");
  }
  return gaussianElimination(matrix, vector, tolerance).solution;
}
