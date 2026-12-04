import { copyFileSync, mkdirSync } from "node:fs";

const source = new URL("../src/data/projects.json", import.meta.url);

const destinationDirectory = new URL("../dist/data/", import.meta.url);

const destination = new URL("projects.json", destinationDirectory);

mkdirSync(destinationDirectory, { recursive: true });
copyFileSync(source, destination);
