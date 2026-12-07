import { copyFileSync, mkdirSync } from "node:fs";

const source = new URL("../src/data/projects.json", import.meta.url);

const destinationDirectory = new URL("../dist/data/", import.meta.url);

const destination = new URL("projects.json", destinationDirectory);

mkdirSync(destinationDirectory, { recursive: true });
copyFileSync(source, destination);

const evaluationSource = new URL("../src/evaluation/data/", import.meta.url);

const evaluationDestination = new URL(
  "../dist/evaluation/data/",
  import.meta.url,
);

mkdirSync(evaluationDestination, { recursive: true });

for (const file of ["development.json", "holdout.json"]) {
  copyFileSync(
    new URL(file, evaluationSource),
    new URL(file, evaluationDestination),
  );
}
