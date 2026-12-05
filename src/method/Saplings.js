import { Dir, Packs } from "@const/Directories";
import { Ctx } from "@const/RunContext";
import { WoodTypes } from "@const/WoodTypes";
import { LOGGER } from "@util/Logger";
import { SpriteMaker } from "@util/SpriteMaker";
import { Templates } from "@util/Templates";
import { Wood } from "@util/Wood";
import { execSync } from "child_process";

const VANILLA_OVERRIDES = [
  "assets/minecraft/lang/en_us.json",
  "assets/minecraft/models/block/mangrove_propagule_hanging_0.json",
  "assets/minecraft/models/block/mangrove_propagule_hanging_1.json",
  "assets/minecraft/models/block/mangrove_propagule_hanging_2.json",
  "assets/minecraft/models/block/mangrove_propagule_hanging_3.json",
  "assets/minecraft/models/block/mangrove_propagule_hanging_4.json",
  "assets/minecraft/models/block/potted_mangrove_propagule.json",
  "assets/minecraft/models/item/mangrove_propagule.json",
  "assets/minecraft/textures/block/mangrove_propagule_hanging.png",
  "assets/minecraft/textures/item/mangrove_propagule.png",
];

/** @param {WoodDef} wood */
function getOverridesForWood(wood) {
  const namespace = wood.namespace;
  const saplingAsset = wood.saplingAsset();
  return [
    `assets/${namespace}/blockstates/${saplingAsset}.json`,
    `assets/${namespace}/models/block/${saplingAsset}.json`,
    `assets/${namespace}/textures/block/${saplingAsset}.png`,
  ];
}

Dir.registerPostProcess(() => {
  execSync("rm -rf ./assets", { cwd: Ctx.WORK_DIR });
  execSync(`mv -f ${Packs.SAPLINGS}/assets .`, { cwd: Ctx.WORK_DIR });

  const overrides = [
    ...VANILLA_OVERRIDES,
    ...WoodTypes.allNamespaces()
      .flatMap(WoodTypes.resolveSet)
      .map(Wood.define)
      .flatMap(getOverridesForWood),
  ];

  const parentDirs = new Set(
    overrides.map((path) => path.replace(/\/[^\/]*$/, "")),
  );

  for (const dir of parentDirs) {
    execSync(`mkdir -p ${Packs.SAPLINGS}/${dir}`, { cwd: Ctx.WORK_DIR });
  }

  for (const path of overrides) {
    execSync(`mv ${path} ${Packs.SAPLINGS}/${path} 2> /dev/null || true`, { cwd: Ctx.WORK_DIR });
  }

  execSync("find . -type d -empty -delete", { cwd: Ctx.WORK_DIR });
});

export const Saplings = {
  /** @param {WoodDef} wood */
  markToUpdate(wood) {
    Ctx.NEW_SAPLINGS.set(wood.id, true);
  },

  /** @param {WoodDef} wood */
  updateForWood(wood, standalone = true) {
    if (standalone) {
      execSync(`cp -r ./assets ${Packs.SAPLINGS}/`, { cwd: Ctx.WORK_DIR });
    }

    this.markToUpdate(wood);

    execSync(`mkdir -p ${Dir.MOD.blockstates(Packs.SAPLINGS)}`);
    execSync(`mkdir -p ${Dir.MOD.models(Packs.SAPLINGS)}`);

    execSync(`mkdir -p ${wood.blockstates(Packs.SAPLINGS)}`);
    execSync(`mkdir -p ${wood.models(Packs.SAPLINGS)}`);

    Dir.makeTemp(`tmp/saplings/${wood.typeAsset}`, async (dir) => {
      await SpriteMaker.SAPLINGS.updateSaplingSprites(dir, wood);
      await SpriteMaker.SAPLINGS.updateStemSprites(dir, wood);
      SpriteMaker.SAPLINGS.updateSeedSprites(dir, wood);

      if (!Ctx.NEW_SAPLINGS.get(wood.id)) {
        execSync(`rm -rf ${dir}`);
        LOGGER.warn(`Failed to update sapling for '${wood.id}' wood type`);
        return;
      }

      Templates.BLOCKSTATES.SEED.defineFor(wood);
      Templates.ITEMS.SEED.defineFor(wood);

      if (wood.type !== "mangrove") {
        Templates.BLOCKSTATES.SAPLING.defineFor(wood);
        Templates.BLOCKSTATES.SAPLING_STEM.defineFor(wood);
      }

      Templates.MODELS.SAPLING.defineFor(wood);
      Templates.MODELS.SEEDLING.defineFor(wood);
      Templates.MODELS.SEED.defineFor(wood);

      console.log(`...updated sapling for '${wood.id}' wood type`);
    });
  },

  updateAll(woodSet = []) {
    console.log(`Updating saplings for all ${woodSet.length} wood types...`);

    const woodAssets = woodSet
      .map((wood) => Wood.define(wood))
      .filter((wood) => !wood.isStripped());

    execSync(`cp -r ./assets ${Packs.SAPLINGS}/`, { cwd: Ctx.WORK_DIR });

    for (const wood of woodAssets) {
      Saplings.updateForWood(wood, false);
    }
  },
};
