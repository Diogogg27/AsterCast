export function calculate(input: string): string | null {
  if (input.length > 200) return null;
  const tokens = input.replaceAll(",", ".").replace(/[×x]/gi, "*").replaceAll("÷", "/")
    .match(/\d+(?:\.\d+)?|\.\d+|\S/g) ?? [];
  let index = 0;
  function factor(): number {
    const token = tokens[index++];
    if (token === "-") return -factor();
    if (token === "+") return factor();
    let value = Number(token);
    if (token === "(") {
      value = sum();
      if (tokens[index++] !== ")") return NaN;
    }
    if (tokens[index] === "%") {
      index++;
      value /= 100;
    }
    if (tokens[index] === "^") {
      index++;
      value **= factor();
    }
    return value;
  }
  function product() {
    let value = factor();
    while (tokens[index] === "*" || tokens[index] === "/") {
      const operator = tokens[index++];
      const right = factor();
      if (operator === "/" && right === 0) return NaN;
      value = operator === "*" ? value * right : value / right;
    }
    return value;
  }
  function sum() {
    let value = product();
    while (tokens[index] === "+" || tokens[index] === "-") {
      value += (tokens[index++] === "+" ? 1 : -1) * product();
    }
    return value;
  }
  const result = sum();
  if (index !== tokens.length || !Number.isFinite(result)) return null;
  return String(Number(result.toPrecision(15))).replace(".", ",");
}
