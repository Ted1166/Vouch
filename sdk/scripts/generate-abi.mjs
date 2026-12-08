import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "..", "contracts", "out");
const target = join(root, "src", "abi");

const contracts = [
    ["payeeGuardAbi", "PayeeGuard"],
    ["sessionKeyModuleAbi", "SessionKeyModule"],
    ["receiptRegistryAbi", "ReceiptRegistry"],
    ["payeeIdentityAdapterAbi", "PayeeIdentityAdapter"],
];

mkdirSync(target, { recursive: true });

const exportsList = [];
for (const [constName, contractName] of contracts) {
    const artifact = JSON.parse(
        readFileSync(join(out, `${contractName}.sol`, `${contractName}.json`), "utf8"),
    );
    const file = `${contractName}.ts`;
    writeFileSync(
        join(target, file),
        `export const ${constName} = ${JSON.stringify(artifact.abi, null, 2)} as const;\n`,
    );
    exportsList.push(`export { ${constName} } from "./${contractName}.js";`);
}

writeFileSync(join(target, "index.ts"), `${exportsList.join("\n")}\n`);
console.log(`wrote ${contracts.length} abi files`);
