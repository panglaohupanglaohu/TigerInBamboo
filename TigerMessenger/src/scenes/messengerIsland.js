import {moonLakePreservedRegion} from '../world/morrisPreservedRegions.js';
import {installMainIslandEdgeCleanup} from '../world/mainIslandEdgeCleanup.js';
import {prepareMorrisElderEnsemble,moveMorrisElderEnsemble,installMorrisGroundOwnership,applyMorrisSeaPalette} from '../world/morrisElderPlacement.js?v=morris-live-r42';
import {sfxMorrisBird,getMorrisBirdAudioStatus} from '../audio/worldSfx.js';
import {createMorrisIsland} from '../world/morrisIsland.js?v=apostles-r5';
import {finishStartupSteps} from '../core/startupTasks.js';
import {applyTargetLandscapePalette} from '../world/citadel/targetLandscapePalette.js';
import {applyTownscaperTargetMaterials} from '../world/citadel/townscaperTargetMaterials.js';
import {applyCitadelTargetOcean} from '../world/citadel/targetAtmosphere.js';
import {seatTerracedSeaStacksSteps} from '../world/seaStackTerraces.js?v=apostles-r4b';
import {applyCityColourStudy} from '../world/citadel/cityColourStudy.js';
import {applyCitadelBayLayout} from '../world/citadel/bayLayout.js';
import {placeBookshopTown} from '../world/bookshopTownSite.js';
import {removeRequestedGateMountains} from '../world/gateMeetingConnection.js';
import {installBookshopRobots} from '../world/bookshopRobotBase.js?v=robot-base-r1';
import {relocateCrystalCore} from '../world/crystalCorePlacement.js';
import {installSwampBridgeClearance} from '../world/swampBridgeClearance.js';
import {installHighlandGate} from '../world/citadel/highlandGate.js';
import {finishCrystalV9Scene} from '../world/crystalV9.js';
import {citadelCoastalTramEnabled} from "../world/citadel/coastalTramRoute.js";
import {crystalV7Round} from '../world/crystalV7Layout.js';
import {shapeCrystalV7Cove} from '../world/crystalV7Runtime.js';
import shoreStones from "../world/saihojiShoreStonesData.js";
import {applyFrontHarborCoast} from "../world/citadel/frontHarborCoast.js";
import {alignReleasedLighting} from "../world/citadel/releasedLighting.js";
import {buildTerracePlanting} from "../world/citadel/terracePlanting.js";
import {groundCitadelShrubs} from "../world/citadel/shrubGrounding.js";
import {compactNewCityTerrain} from '../world/citadel/compactNewCity.js';
import {buildNewCityRockShoulder} from '../world/citadel/rockShoulder.js';
import {applyCitadelMountainStudy} from '../world/citadel/mountainStudy.js';
import {buildUpperRockTerraces} from '../world/citadel/upperRockTerraces.js';
import {loadMasterTerrainCandidate} from '../world/citadel/masterTerrainCandidate.js';
import {applyCitadelHarborSeabed} from '../world/citadel/harborSeabedCandidate.js';
import {applyOldCityParcelCandidate} from '../world/citadel/oldCityParcelCandidate.js';
import {buildCitadelTownAssembly} from '../world/odysseyCitadel.js';
import {buildIntegratedFrontGate} from '../world/citadel/integratedFrontGate.js';
import {buildRetainingPlanting} from '../world/citadel/retainingPlanting.js';
import {buildPlazaRetainingWall} from '../world/citadel/plazaRetainingWall.js';
import {adaptCitadelMountainForest} from '../world/citadel/mountainForest.js';
import {buildOldShoreArcades} from '../world/citadel/oldShoreArcades.js';
import {buildOldCitySupport} from '../world/citadel/oldCitySupport.js';
import {buildOldTownPlinth} from '../world/citadel/oldTownPlinth.js';
import {applyOldTownPalace} from '../world/citadel/holyCityStyleV2.js';
import {applyOldCityCoastalSlope} from '../world/citadel/oldCityCoastalSlope.js';
import {buildCitadelShorePlanting} from '../world/citadel/shorePlanting.js';
import {applyCitadelTierLighting} from '../world/citadel/tierLighting.js';
import {buildOldShoreApproach} from '../world/citadel/oldShoreApproach.js';
import {conformWestMassifToOcean} from '../world/citadel/westMassifBlender.js';
import {buildFrontHarborApproach} from '../world/citadel/frontHarborApproach.js';
import {applyFrontStrataBlender} from '../world/citadel/frontStrataBlender.js';
import {shapeFrontCoastalSlope} from '../world/citadel/frontCoastalSlope.js';
import {shapeWestCoastalSlope,openWesternRailCoast} from '../world/citadel/westCoastalSlope.js';
import {alignCitadelPerimeterToOcean} from '../world/citadel/perimeterOceanAlignment.js';
import {groundCitadelCanopies} from '../world/citadel/canopyGrounding.js';
// =====================================================================
//  场景：信使主岛（装配器）
//  出生 / 交通 / 城堡 / 水晶城 / 逐帧更新拆到 scenes/messenger/
// =====================================================================
import * as THREE from "three";
import { PLANET_RADIUS } from "../world/planet.js";
import { buildCrystalMotherPort } from "../world/crystalMotherPort.js";
import { buildWorld } from "../world/platforms.js";
import { buildHills, groundLiftAt } from "../world/hills.js";
import { decorateFarSide, decoratePlayZone, createCloudRing, settleBuriedAssets, decorateCorridorForests } from "../world/nature.js?v=bookshop-clearance-20260908";
import { fitBookshopPath } from "../assets/bookshopPath.js";
import { createMoonLake } from "../world/lake.js?v=moon-orbit-20261024";
import {installMoonLakeSceneGarden} from '../world/moonLakeSceneGarden.js?v=greg-orbit-20261024';
import { GRAND_CRYSTAL } from "../world/moebiusCity.js";
import { canyonOffsetDir } from "../world/canyon.js";
import { SAIHOJI_ZONES, SAIHOJI_HUB } from "../world/saihoji.js";
import { buildStartingCamp, conformCampShallowsToOcean } from "../world/startingCamp.js";
import { placeObjectOnSphere, latLonToDir, quatYToDir } from "../world/sphereMath.js";
import { createGrassTuft } from "../assets/bookshop.js";
import { createBookshopHydrangeas } from "../assets/hydrangea.js";
import { createCatalogObject } from "../core/buildingCatalog.js";
import { buildOldHarborScene } from "../assets/harbor.js";
import { buildImpastoMossyGround } from "../world/mossyGround.js";
import { mergeStaticGroup } from "../world/geometryMerge.js";
import { WORLD_SCALE } from "../world/worldScale.js";
import { loadCitadelBlock, loadCitadelCombat } from "./messenger/loadCitadel.js?v=20261025-batian-landing-r9";
import { loadMoebiusDistrict, placeMoebiusSwampAndSky } from "./messenger/loadMoebius.js";
import { loadTram, loadCanalNetwork, loadAbandonedGateBlock } from "./messenger/loadTraffic.js";
import { updateMessengerIsland } from "./messenger/updateIsland.js";
import { createSwampBgmState } from "./messenger/swampBgm.js";
import { createBookshopPlantingClearance } from "./messenger/bookshopLayout.js";
import { createPlanetV8Runtime, planetRendererOwnership } from "../world/planetV8/runtime.js";
import {refineCitadelOceanCoast} from '../world/citadel/refineOceanCoast.js';
import {sealCitadelCoastalCliffs} from '../world/citadel/coastalCliffSkirt.js';
import {conformNewCityBackdropToOcean} from '../world/citadel/newCityBackdrop.js';
import { createScoutDefenseSquad } from "../world/scoutDefense.js";
import { pruneTaggedOfficialOceanOccludeds } from "../core/officialOceanOcclusionPruning.js";
import { sampleSceneHeightAt, collectStaticTerrainMeshes } from "../world/planetV8/cloudTerrainRemap.js";
import {buildTargetHillside} from '../world/citadel/targetHillside.js';
import { FEATURES } from "../core/params.js";

/** 正式主页（custom/legacy）挂球面 impostor 云海与曲率海洋，只留水晶城运河，不改全局 DEFAULT_ON。 */
export function officialPagePlanetFeatures(base = FEATURES) {
  const features = { ...base };
  const explicit = features.worldVersion === "v7" || features.worldVersion === "v8" || features.worldVersion === "v9";
  if (!explicit) {
    features.cloudImpostorV1 = true;
    features.curvedWaterV1 = true;
    features.oceanWorldRoutesV1 = true;
    features.legacyCanalWorld = false;
    features.canalScope = "crystal-city";
    features.highlandIslandLift = 0;
    features.saihojiIslandLift = 3.2;
    features.bookshopIslandLift = 3.2;
    if (!["v8", "v9"].includes(features.planetPresentationVersion)) {
      features.planetPresentationVersion = "v9";
    }
  }
  return features;
}

// 苔庭周边地被与西芳寺六景共用一套灰青苔色阶；普通主岛苔丘仍保留
// mossyGround 的鲜黄绿默认色，只有苔庭战区切换到这套更克制的色板。
const SAIHOJI_MOSS_PALETTE = Object.freeze({
  low: 0x3f5f49,
  ink: 0x4b7052,
  emerald: 0x587d59,
  fresh: 0x688e64,
  // 与主岛 paintPlanetMossSea 的中间色一致，足迹最外缘才能真正回到周边草地。
  edge: 0x4d9b69,
});

// 玩家 2026-09-02 在场上站定后读出的落点，是地形最终形态下的实测值。
const ELDER_SPOT = new THREE.Vector3(-69.7, 142.01, 27.71);

/**
 * 弹唱老人直接落在玩家选定的世界坐标上，挂在 scene 下不跟随任何建筑。
 * 之前挂书店做子节点会被地图编辑器存档搬走；地形本身在运行时不动，
 * 所以这里用世界坐标反而是稳定解。+Y 对齐球面法线保证人站着而不是躺着。
 */
function placeElderAtWorldPoint(elder, scene, colliders, spot = ELDER_SPOT) {
  elder.removeFromParent();
  scene.add(elder);
  elder.position.copy(spot);
  elder.quaternion.copy(quatYToDir(spot.clone().normalize()));
  elder.scale.setScalar(1);
  elder.visible = true;
  elder.updateMatrixWorld(true);

  const world = elder.position.clone();
  const elderCol = colliders?.find((entry) => entry.kind === "elder");
  if (elderCol) elderCol.position.copy(world);
  else colliders?.push({ position: world.clone(), radius: 0.8, kind: "elder" });
  return { world, radius: world.length() };
}

/** @type {import("./sceneApi.js").SceneModule} */
export const messengerIslandScene = {
  id: "messenger",
  name: "信使主岛",
  description: "送信玩法关卡：平台、土坡、月牙湖码头、背侧大湖、植被与云环",

  load(ctx) { return finishStartupSteps(this.loadSteps(ctx)); },

  *loadSteps(ctx) {
    yield '正在构建岛屿地形…';
    const scene = ctx.scene;
    const R = ctx.planetRadius ?? PLANET_RADIUS;

    const platforms = buildWorld(scene);
    const hills = buildHills(scene, R);
    const planetFeatures = officialPagePlanetFeatures({ ...FEATURES, ...(ctx.options?.planetV8?.features || {}) });
    const planetLayers = planetRendererOwnership(planetFeatures);
    const clouds = planetLayers.clouds ? [] : createCloudRing(scene, R);
    yield '正在布置岛屿植被…';
    const playZone = decoratePlayZone(scene, R);
    const camp = buildStartingCamp(scene, R);
    const farSide = decorateFarSide(scene, R);
    const moonLake = createMoonLake(scene, R);

    yield '正在构建港口…';
    const harborBuilt = buildOldHarborScene({ seed: 8844 });
    const harbor = harborBuilt.group;
    scene.add(harbor);
    let messengerLandmarks = null;

    const grandDir = latLonToDir(GRAND_CRYSTAL.lat, GRAND_CRYSTAL.lon, new THREE.Vector3());
    const grandTopTarget = grandDir
      .clone()
      .multiplyScalar(R + canyonOffsetDir(grandDir) + GRAND_CRYSTAL.h * 0.96);
    yield '正在铺设铁路…';
    const tramSystem = loadTram({ scene, R, hills, camp, grandTopTarget, citadelEastGlobalCrossing:ctx.options?.citadelEastGlobalCrossing });
    yield '正在构建水晶城…';
    const moebiusPack = loadMoebiusDistrict({ scene, R, tramSystem });
    yield '正在构建高山圣城…';
    const citadelPack = loadCitadelBlock({
      scene,
      R,
      moonLake,
      camp,
      harbor,
      harborBuilt,
      tramSystem,
      highlandIslandLift: planetFeatures.highlandIslandLift || 0,
    });

    yield '正在构建高山之门…';
    installHighlandGate({scene,tramSystem});

    // 云贴地重投影（方案 A）· 阶段 0：可见地形清单。createPlanetV8Runtime 已挪到
    // harbor / moebius / citadel 构建之后，保证云采样时这些 group 已在场景中。
    // 清单经 collectStaticTerrainMeshes 收集为静态 mesh：排除飞鸟群/气泡艇等瞬态
    // 对象（否则云会贴着鸟飞）与水面节点；水域云走海平面兜底不被拽入水下。
    const moebiusRoot = moebiusPack?.moebius?.group || moebiusPack?.moebius;
    const transientExcludes = [
      moebiusPack?.moebius?.flocks, // moebius 城鸟群（数组）
      moebiusPack?.flock,
      moebiusPack?.hallFlock,
      moebiusPack?.bubblePods,
      citadelPack?.birdVortex,            // 圣城阳台鸟旋涡
      citadelPack?.terraceBirds?.primary,
    ];
    const terrainMeshes = [
      ...collectStaticTerrainMeshes(hills?.mesh, transientExcludes),
      ...collectStaticTerrainMeshes(hills?.skirt, transientExcludes),
      ...collectStaticTerrainMeshes(harbor, transientExcludes),
      ...collectStaticTerrainMeshes(citadelPack?.odysseyCitadel, transientExcludes),
      ...collectStaticTerrainMeshes(moebiusRoot, transientExcludes),
    ];
    yield '正在构建海洋与天空…';
    const planetV8 = createPlanetV8Runtime({
      scene,
      planet: ctx.planet,
      radius: R,
      seed: ctx.options?.planetV8?.seed ?? FEATURES.terrainSeed ?? 42,
      features: planetFeatures,
      terrainMeshes,
      deferCloudTerrain:true,
    });
    const coastalCity=citadelPack?.odysseyCitadel?.getObjectByName('highland-west-city');
    const worldOcean=scene.getObjectByName('planet-v8-curved-ocean');
    if (worldOcean?.userData.officialOcean && coastalCity){
      // 2026-09-18 主人报告启动炸掉：烘焙候选模块的指纹校验 throw 会炸掉整个启动。
      // 圣城塑形链改为单步容错：单步失败告警跳过，链条继续——游戏必须能启动，
      // 烘焙资产失配的模块单独告警，事后重跑 Blender 烘焙即可恢复。
      var citadelSteps = [
        ['refineCitadelOceanCoast', function(){ refineCitadelOceanCoast(worldOcean,coastalCity,R); }],
        ['shapeWestCoastalSlope', function(){ shapeWestCoastalSlope(citadelPack.odysseyCitadel,R); }],
        ['shapeFrontCoastalSlope', function(){ shapeFrontCoastalSlope(citadelPack.odysseyCitadel,R); }],
        ['alignCitadelPerimeterToOcean', function(){ alignCitadelPerimeterToOcean(citadelPack.odysseyCitadel,R); }],
        ['applyFrontStrataBlender', function(){ applyFrontStrataBlender(citadelPack.odysseyCitadel); }],
        ['buildFrontHarborApproach', function(){ buildFrontHarborApproach(citadelPack.odysseyCitadel,R); }],
        ['buildOldShoreApproach', function(){ buildOldShoreApproach(citadelPack.odysseyCitadel,harbor,R); }],
        ['applyCitadelTierLighting', function(){ applyCitadelTierLighting(citadelPack.odysseyCitadel); }],
        ['sealCitadelCoastalCliffs', function(){ sealCitadelCoastalCliffs(citadelPack.odysseyCitadel,R); }],
        ['applyOldCityCoastalSlope', function(){ applyOldCityCoastalSlope(citadelPack.odysseyCitadel); }],
        ['compactNewCityTerrain', function(){ compactNewCityTerrain(citadelPack.odysseyCitadel); }],
        ['conformNewCityBackdropToOcean', function(){ conformNewCityBackdropToOcean(coastalCity,R,citadelCoastalTramEnabled() ? tramSystem.curve : null); }],
        ['buildTargetHillside', function(){ buildTargetHillside(citadelPack.odysseyCitadel,coastalCity); }],
        ['conformWestMassifToOcean', function(){ conformWestMassifToOcean(citadelPack.odysseyCitadel,R); }],
        ['openWesternRailCoast', function(){if(citadelCoastalTramEnabled())openWesternRailCoast(citadelPack.odysseyCitadel,R);}],
        ['buildOldCitySupport', function(){ buildOldCitySupport(citadelPack.odysseyCitadel); }],
        ['buildOldTownPlinth', function(){ buildOldTownPlinth(citadelPack.odysseyCitadel, R); }],
        ['applyOldTownPalace', function(){ applyOldTownPalace(citadelPack.odysseyCitadel.getObjectByName('castleContainer') || citadelPack.odysseyCitadel); }],
        ['buildOldShoreArcades', function(){ buildOldShoreArcades(citadelPack.odysseyCitadel); }],
        ['buildCitadelShorePlanting', function(){ buildCitadelShorePlanting(citadelPack.odysseyCitadel,R); }],
        ['buildPlazaRetainingWall', function(){ buildPlazaRetainingWall(citadelPack.odysseyCitadel,R); }],
        ['buildNewCityRockShoulder', function(){ buildNewCityRockShoulder(citadelPack.odysseyCitadel); }],
        ['buildUpperRockTerraces', function(){ buildUpperRockTerraces(citadelPack.odysseyCitadel); }],
        ['buildRetainingPlanting', function(){ buildRetainingPlanting(citadelPack.odysseyCitadel,R); }],
        ['buildIntegratedFrontGate', function(){ buildIntegratedFrontGate(citadelPack.odysseyCitadel,R); }],
        ['loadMasterTerrainCandidate', function(){ loadMasterTerrainCandidate(citadelPack.odysseyCitadel); }],
        ['applyCitadelHarborSeabed', function(){ applyCitadelHarborSeabed(scene,citadelPack.odysseyCitadel,R); }],
        ['applyOldCityParcelCandidate', function(){ applyOldCityParcelCandidate(citadelPack.odysseyCitadel,buildCitadelTownAssembly); }],
        ['alignReleasedLighting', function(){ alignReleasedLighting(citadelPack.odysseyCitadel,R); }],
        ['buildTerracePlanting', function(){ buildTerracePlanting(citadelPack.odysseyCitadel,R); }],
        ['groundCitadelShrubs', function(){ groundCitadelShrubs(citadelPack.odysseyCitadel,R); }],
        ['groundCitadelCanopies', function(){ groundCitadelCanopies(citadelPack.odysseyCitadel,R); }],
        ['adaptCitadelMountainForest', function(){ adaptCitadelMountainForest(citadelPack.odysseyCitadel,R); }],
      ];
      for (var si = 0; si < citadelSteps.length; si++) {
        yield '正在整理圣城地形（' + (si + 1) + '/' + citadelSteps.length + '）…';
        try { citadelSteps[si][1](); }
        catch (e) { console.warn('[citadel] ' + citadelSteps[si][0] + ' 跳过: ' + (e && e.message || e)); }
      }
    }

    if (worldOcean?.userData.officialOcean) conformCampShallowsToOcean(camp.group, worldOcean, R);
    if (worldOcean?.userData.officialOcean && coastalCity) applyFrontHarborCoast(scene,citadelPack.odysseyCitadel);

    applyCitadelBayLayout(citadelPack.odysseyCitadel,R);
    const eastStartup=tramSystem.terrainPreparation;
    yield '正在整理山体与岩面植被…';
    applyCitadelMountainStudy(citadelPack.odysseyCitadel,R,
      eastStartup?tramSystem.bootstrapCurves:tramSystem.curves,
      eastStartup?tramSystem.bootstrapRelease:tramSystem.citadelTransitRelease,
      eastStartup?{artifact:eastStartup.artifact,consumerCurves:tramSystem.curves}:null);
    applyCitadelTargetOcean(worldOcean,scene.getObjectByName('castleContainer'));
    applyCityColourStudy(citadelPack.odysseyCitadel);
    applyTownscaperTargetMaterials(scene.getObjectByName('castleContainer'));
    applyTargetLandscapePalette(scene.getObjectByName('castleContainer'));

    // 三重门编译锚点保留给门侧巡检逻辑，侦察队实际以门的 seatRoot
    // 读取最新姿态，保证开发者菜单搬迁叹息之门后仍能正确赶赴目标。
    const tripleGateLandmark = planetV8.compiler?.manifest?.find((entry) => entry.id === "triple-gate") || {
      id: "triple-gate",
      direction: [-0.46, 0.88, 0.09],
      forward: [0, 0, 1],
    };
    const tripleGateSample = planetV8.compiler?.surface?.sample?.(tripleGateLandmark.direction) || null;

    // 2026-09-18 主人：书店从右侧山坡挪到月亮（月亮湖）左侧、发信人与月亮之间
    // 的岛面平地上（旧位 11.5/5.5 在走廊尽头山坡边缘）。
    const bookshopX = -3.3 * WORLD_SCALE;
    const bookshopZ = 5.8 * WORLD_SCALE;
    yield '正在布置书店与湖沼…';
    const bookshop = createCatalogObject("bookshop", {
      signLine1: "HARD TO FIND",
      signLine2: "BOOKSHOP",
    });
    bookshop.userData.mapUid = "world-bookshop";
    placeObjectOnSphere(bookshop, bookshopX, bookshopZ, groundLiftAt(bookshopX, bookshopZ), R);
    // Approved old-town target: place the original small tourist shop on the independent base waterfront.
    placeBookshopTown(bookshop,R);
    bookshop.add(createBookshopHydrangeas({ layout: bookshop.userData.blenderArt ? 'blender-v3' : 'original' }));
    scene.add(bookshop);

    const skyPack = placeMoebiusSwampAndSky({
      scene,
      R,
      moebius: moebiusPack.moebius,
      grandDir: moebiusPack.grandDir,
      bubblePods: moebiusPack.bubblePods,
      bookshop,
    });
  // 弹唱老人：玩家指定的固定落点。
  {
    let elder = camp?.landmarks?.elder || null;
    if (!elder) scene.traverse((o) => { if (!elder && o.name === "music-elder") elder = o; });
    if (elder) {
      const placed = placeElderAtWorldPoint(elder, scene, camp?.colliders);
      console.log("[ELDER] 已放到指定落点 r=" + placed.radius.toFixed(1));
    } else {
      console.warn("[ELDER] 未找到 music-elder，老人未放置");
    }
  }

    const canalsRemoved = new URLSearchParams(globalThis.location?.search || "").get("canals") !== "1";
    yield '正在连接水路与交汇城堡…';
    const traffic = loadCanalNetwork({
      scene,
      R,
      moonLake,
      bookshop,
      camp,
      odysseyCitadel: citadelPack.odysseyCitadel,
      citadelRange: citadelPack.citadelRange,
      citySeaLake: moebiusPack.citySeaLake,

      canyonDir: moebiusPack.canyonDir,
      harbor,
      harborBuilt,
      legacyCanalWorld: planetFeatures.legacyCanalWorld,
      // 2026-10-15 (user): the area is open ocean now; canals and the canal-junction town are removed.
      // Ocean warship patrol (oceanWorldRoutes) is unaffected. ?canals=1 restores both.
      canalScope: canalsRemoved ? "none" : (planetFeatures.canalScope || (planetFeatures.legacyCanalWorld ? "world" : "none")),
      buildCanalJunction: !canalsRemoved && FEATURES.canalJunctionV1 !== false,
      oceanWorldRoutes: planetFeatures.oceanWorldRoutesV1 === true,
      canalBoatsOut: {
        onBoatChange(b) {
          if (messengerLandmarks) messengerLandmarks.boat = b;
        },
      },
    });

    {
      let s = 41;
      const rnd = () => {
        s = (Math.imul(1664525, s) + 1013904223) >>> 0;
        return s / 0x100000000;
      };
      for (let i = 0; i < 16; i++) {
        const a = rnd() * Math.PI * 2;
        const d = 2.4 + rnd() * 2.2;
        const x = bookshopX + Math.cos(a) * d;
        const z = bookshopZ + Math.sin(a) * d;
        const tuft = createGrassTuft();
        tuft.position.copy(bookshop.localToWorld(new THREE.Vector3(Math.cos(a)*d,0.01,Math.sin(a)*d)));
        tuft.quaternion.copy(bookshop.quaternion);
        tuft.rotateY(rnd() * Math.PI * 2);
        scene.add(tuft);
      }
    }

    yield '正在布置港湾与苔庭…';
    const crystalMotherPort = new URLSearchParams(location.search).get("crystalMotherPort") !== "0"
      ? buildCrystalMotherPort({scene, platforms, city: moebiusPack.moebius, boats: traffic.canalBoats?.boats}) : null;
    const mossAvoidCommon = tramSystem.curve.getPoints(60).map((p) => ({
      position: p,
      radius: 1.2,
      flatten: true,
    }));
    mossAvoidCommon.push({
      position: bookshop.position,
      radius: bookshop.userData.collideRadius || 3,
      flatten: true,
    });
    const zoneAvoid = SAIHOJI_ZONES.map((z) => ({
      position: latLonToDir(z.lat, z.lon, new THREE.Vector3()).multiplyScalar(R),
      radius: z.radius + 1,
      flatten: true,
    }));
    const mossSaihoji = buildImpastoMossyGround({
      // 苔庭中枢：**从 SAIHOJI_HUB 取，不要手抄 (56, -120)**。
      // 这里原本硬写着经纬度，与 world/saihoji.js 的 SAIHOJI_HUB 是同一事实的两份副本；
      // 一旦苔庭做球面平移，忘改这里就会让苔丘留在旧位、和六景脱开。
      // 同一个病 2026-09-05 已在配色上犯过两次（面板硬抄色值 vs 生产色板）。
      dir: latLonToDir(SAIHOJI_HUB.lat, SAIHOJI_HUB.lon, new THREE.Vector3()),
      planetRadius: R,
      seed: 9101,
      yaw: 0.6,
      // 主人 2026-09-05：苔庭整体空间 ×2（rx 9.2→18.4 / rz 5.8→11.6），
      // 分段 28→48 保住地形细节密度
      footprint: { rx: 18.4, rz: 11.6, segments: 48 },
      heightScale: 0.55,
      // 主人验收 2026-08-29：苔庭降到刚露出海面（海 0.72 → 盘面 ≈+0.6），
      // 士兵涉水仅踝深；原 3.2 令周边士兵腰深泡在海里
      baseLift: 0.62,
      palette: SAIHOJI_MOSS_PALETTE,
      avoidWorld: [...mossAvoidCommon, ...zoneAvoid],
    });
    scene.add(mossSaihoji);
    {
      // Sparse gray shore stones, sampled from the actual terrain/sea intersection.
      const screeGroup = new THREE.Group();
      screeGroup.name = "saihoji-shore-stones";
      screeGroup.userData.presentationOnly = true;
      const STONE_SCALE = 3.5; // 主人要求：岸石放大 3–4 倍（2026-12-19）
      for (const row of shoreStones.rocks) {
        const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0),
          new THREE.MeshStandardMaterial({ color: `#${row.color}`, roughness: 1, flatShading: true }));
        rock.position.fromArray(row.position);
        rock.scale.fromArray(row.scale.map(v => v * STONE_SCALE));
        rock.rotation.y = row.yaw;
        rock.castShadow = true;
        screeGroup.add(rock);
      }
      mergeStaticGroup(screeGroup);
      mossSaihoji.add(screeGroup);
    }
    const mossSwamp = crystalV7Round()>=3 ? new THREE.Group() : buildImpastoMossyGround({
      dir: skyPack.moebiusSwamp
        ? skyPack.moebiusSwamp.position.clone().normalize()
        : moebiusPack.grandDir.clone(),
      planetRadius: R,
      seed: 7743,
      yaw: 1.9,
      avoidWorld: mossAvoidCommon,
    });
    scene.add(mossSwamp);

    const colliders = [
      ...playZone.colliders,
      ...camp.colliders,
      ...farSide.colliders,
      ...citadelPack.harborColliders,
      { position: bookshop.position.clone(), radius: bookshop.userData.collideRadius },
      { position: citadelPack.odysseyCitadel.position.clone(), radius: 6.0 },
    ];
    if (moonLake?.deepCollider) colliders.push(moonLake.deepCollider);

    yield '正在构建叹息之门…';
    const gatePack = loadAbandonedGateBlock({
      scene,
      R,
      tramSystem,
      flock: moebiusPack.flock,
      canyonDir: moebiusPack.canyonDir,
    });
    if(crystalV7Round()>=3)shapeCrystalV7Cove(gatePack.abandonedGate,skyPack.moebiusSwamp);
    yield '正在整理水晶城与湖沼…';
    finishCrystalV9Scene({scene,city:moebiusPack.moebius,swamp:skyPack.moebiusSwamp,gate:gatePack.abandonedGate});
    if(crystalV7Round()>=3)relocateCrystalCore({scene,pack:moebiusPack,swamp:skyPack.moebiusSwamp,port:crystalMotherPort});
    if(crystalV7Round()>=3)installSwampBridgeClearance(scene,skyPack.moebiusSwamp);
    if(crystalV7Round()>=3)removeRequestedGateMountains(gatePack.abandonedGate);
    // 舰队分队的两个后期绑定：combatPack 在下面才创建，先留个引用槽。
    // 侦察机每帧才去读它，所以「创建顺序」和「使用顺序」可以错开——
    // 硬要把 scoutDefense 挪到 combatPack 之后会打乱废弃之门那一块的装配顺序。
    let combatPackRef = null;
    /** 战场中心 = 主舰（莫比斯机队）的地面投影。「随主舰移动」在侦察机这一侧的落点 */
    const fleetAnchorDir = (() => {
      const acc = new THREE.Vector3();
      const tmp = new THREE.Vector3();
      const smooth = new THREE.Vector3();
      let primed = false;
      let lastT = 0;
      return () => {
        const members = (skyPack.aircraftSquad?.userData?.members || []).filter((m) => m?.parent);
        if (!members.length) { primed = false; return null; }
        acc.set(0, 0, 0);
        for (const m of members) acc.add(m.getWorldPosition(tmp));
        acc.multiplyScalar(1 / members.length);
        if (acc.lengthSq() < 1e-8) return null;
        acc.normalize();
        // ---- 低通：圆心不许跟着主舰的高频动作跳（主人 2026-09-06）----
        // 苔庭鲸把主舰拽得上下俯冲时，瞬时地面投影每帧都在动；侦察机的盘旋圆心
        // 照着它走，三架机就跟着抽——「跟着莫比斯 aircraft 拉扯癫狂」在侦察机
        // 这一侧的样子。滤掉高频，主舰真正转场（低频）时照样跟得过去。
        const now = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000;
        const dt = primed ? Math.max(0, Math.min(0.25, now - lastT)) : 0;
        lastT = now;
        if (!primed) { smooth.copy(acc); primed = true; return smooth.clone(); }
        smooth.lerp(acc, 1 - Math.exp(-dt / 2.2)).normalize();
        return smooth.clone();
      };
    })();

    const scoutDefense = createScoutDefenseSquad({
      scene,
      radius: R,
      moebius: moebiusPack.moebius,
      abandonedGate: gatePack.abandonedGate,
      getCityBirdFlocks: () => moebiusPack.moebius?.birdFlocks || null,
      getGateBirdVortex: () => gatePack.gateBirdVortex || null,
      surfacePosition: tripleGateSample?.position,
      count: 5,
      // 主人 2026-09-06：抽 3 架编入莫比斯舰队（前出侦查 + 曳光指示），
      // 水晶城留 2 架守原岗——两条故事线都保住。
      fleetCount: 3,
      getFleetAnchor: fleetAnchorDir,
      getFleetTargets: () => {
        var base = combatPackRef?.vanguardAssault?.tourTargets?.() || [];
        // 2026-09-18 书店镇袭击战：驻军分遣队进入侦察机队打击池
        var g = combatPackRef?.saihojiPhalanx?.userData?.garrisonTargets?.() || [];
        return base.concat(g);
      },
      // 2026-09-18 袭击巡回区：书店镇（月亮左前平地）与高山古堡前港
      getRaidZones: () => {
        var zones = [];
        var shop = bookshop;
        if (shop) zones.push({ name: 'bookshop', obj: shop });
        var cit = combatPack?.odysseyCitadel;
        if (cit) zones.push({ name: 'citadel', obj: cit });
        return zones;
      },
      // 分工制：曳光只标记，标出来的东西推进舰队的优先打击名单，
      // 由泡机（麻醉）/ 重甲兵（射击格斗）/ 登陆艇（撞飞）各打各的。
      onDesignate: (object) => {
        combatPackRef?.vanguardAssault?.designateTarget?.(object);
      },
    });
    // 兼容旧版调试句柄：现在代表5架侦察机组成的 squad，而非单机。
    const tripleGateScoutAircraft = scoutDefense.root;

    // ---------- 地标连接走廊 · 林带（2026-09-05） ----------
    // 山脊由 hills.js 的走廊丘出，森林在此沿同一条中心线撒。
    // 必须放在电车建成之后：要拿轨道曲线做净空避让，否则树会种在
    // carveHillsForTrack 削平的走廊里、悬在半空。
    // 也必须放在 settleBuriedAssets 之前，让沉降 pass 顺手把边界树落回地表。
    yield '正在布置连接道路与林带…';
    const bookshopPlanting = createBookshopPlantingClearance(bookshop);
    const corridorForest = decorateCorridorForests(scene, R, {
      trackCurves: tramSystem
        ? [tramSystem.curve, ...Object.values(tramSystem.curves || {})]
        : null,
      acceptTree: bookshopPlanting.accepts,
      hills, // 真实网格表面采样：解析高度场在弦面之上，按场种树会悬空
    });
    bookshop.userData.plantingClearance = bookshopPlanting.report;
    colliders.push(...corridorForest.colliders);

    settleBuriedAssets(scene, colliders);
    installMoonLakeSceneGarden({lake:moonLake,hills,platforms,colliders,trackCurves:tramSystem?[tramSystem.curve,...Object.values(tramSystem.curves||{})]:[]});
    placeBookshopTown(bookshop,R); // preserve the moved original shop after legacy settling
    if(bookshop.userData.blenderArt)fitBookshopPath(bookshop,()=>R+.9);
    yield '正在布置书店基地…';
    const bookshopFactoryBase=installBookshopRobots({scene,bookshop,colliders,platforms,R});
    yield '正在布置十二门徒岩面植被…';
    yield* seatTerracedSeaStacksSteps(scene,R,tramSystem.curves,[bookshopFactoryBase,citadelPack.odysseyCitadel.getObjectByName('castleContainer')]);
    // Freeze cloud buffers only after the connected sea-stack landscape exists.
    // Collect the final meshes, including late geometry and its closed cut faces.
    yield '正在贴合云层与最终山体…';
    yield* planetV8.completeCloudTerrainSteps([
      ...collectStaticTerrainMeshes(hills.mesh,transientExcludes),
      ...collectStaticTerrainMeshes(hills.skirt,transientExcludes),
      ...collectStaticTerrainMeshes(harbor,transientExcludes),
      ...collectStaticTerrainMeshes(citadelPack.odysseyCitadel,transientExcludes),
      ...collectStaticTerrainMeshes(moebiusRoot,transientExcludes),
      ...(scene.userData.seaStackCloudSurfaces || []),
    ]);

    // eslint-disable-next-line prefer-const
    yield '正在连接舰队与士兵…';
    const combatPack = loadCitadelCombat({
      scene,
      R,
      odysseyCitadel: citadelPack.odysseyCitadel,
      citadelRange: citadelPack.citadelRange,
      harbor,
      harborBuilt,
      tramSystem,
      aircraftSquad: skyPack.aircraftSquad,
      v4Runtime: citadelPack.v4Runtime,
      planetV8,
    });
    combatPackRef = combatPack; // 侦察机的舰队分队从这一刻起能读到任务状态
    // 正式页海壳内的谷底静态副本不会进入视野。只处理内容工厂明确标记、
    // 且包围范围完整低于海面的子树；战斗、车辆、倒影等动态内容绝不猜测。
    const officialOceanOcclusion = pruneTaggedOfficialOceanOccludeds(scene, { radius: R });

    yield '正在种植繁花锦岛与披锦大马…';
    // Survey the installed authored regions and railway before adding land.
    const morrisObstacles=colliders.map(c=>({position:c.position?.clone(),radius:c.radius??2}));
    for(const object of [bookshop,citadelPack.odysseyCitadel,moebiusPack.moebius,
      gatePack.abandonedGate,skyPack.moebiusSwamp,mossSaihoji,mossSwamp,moonLake.group]){
      if(!object?.getWorldPosition)continue;
      object.updateWorldMatrix(true,true);
      const bounds=new THREE.Box3().setFromObject(object),sphere=bounds.getBoundingSphere(new THREE.Sphere());
      if(sphere.radius<100)morrisObstacles.push({position:sphere.center,radius:sphere.radius+5});
      else morrisObstacles.push({position:object.getWorldPosition(new THREE.Vector3()),radius:32});
    }
    // The original main shell reaches its old rectangular corner/skirt: keep it all.
    morrisObstacles.push({position:new THREE.Vector3(0,R,0),radius:106});
    const morrisDeparture=bookshop.getWorldPosition(new THREE.Vector3()).normalize().multiplyScalar(R);
    const morrisDestination=latLonToDir(SAIHOJI_HUB.lat,SAIHOJI_HUB.lon,new THREE.Vector3()).multiplyScalar(R);
    const morrisRouteMid=morrisDeparture.clone().add(morrisDestination).normalize().multiplyScalar(R);
    const morrisElder=camp?.landmarks?.elder||scene.getObjectByName('music-elder');
    const morrisEnsemble=prepareMorrisElderEnsemble({elder:morrisElder,camp,playZone,corridorForest,colliders,hills,R});
    const morrisProtected=(morrisEnsemble?.fixed??colliders).filter(c=>c.position).map(c=>({position:c.position.clone(),radius:Math.max(1,c.radius??1),floorRadius:morrisEnsemble?.sourceSample(c.position)??R+.6}));
    const morrisMoonPreservation=moonLakePreservedRegion(moonLake);
    const morrisIsland=createMorrisIsland({preservedRegions:[morrisMoonPreservation],scene,R,obstacles:morrisObstacles,near:morrisRouteMid,anchor:morrisEnsemble?.anchor,awayFrom:{position:moonLake.group.getWorldPosition(new THREE.Vector3()),radius:morrisMoonPreservation.radius},sourceSample:morrisEnsemble?.sourceSample,protectedSites:morrisProtected,route:{departure:morrisDeparture,destination:morrisDestination},birdAudio:{play:sfxMorrisBird,status:getMorrisBirdAudioStatus},
      curves:[tramSystem.curve,...Object.values(tramSystem.curves||{})]});
    moveMorrisElderEnsemble({ensemble:morrisEnsemble,island:morrisIsland});
    const mainIslandEdgeCleanup=installMainIslandEdgeCleanup({platforms,hills,colliders,trackCurves:[tramSystem.curve,...Object.values(tramSystem.curves||{})],R});
    installMorrisGroundOwnership({island:morrisIsland,hills,platforms});
    morrisIsland.report.seaPalette=applyMorrisSeaPalette(scene.getObjectByName('planet-v8-curved-ocean'),morrisIsland.root,morrisIsland.report.radius,[tramSystem.curve,...Object.values(tramSystem.curves||{})],morrisIsland.preservation);
    morrisIsland.report.mainIslandEdgeCleanup={revision:mainIslandEdgeCleanup.revision,status:mainIslandEdgeCleanup.status,clearedTexels:mainIslandEdgeCleanup.clearedTexels,shadowMasks:mainIslandEdgeCleanup.shadowMasks};

    messengerLandmarks = {
      playZone,
      camp,
      farSide,
      bookshop,
      tramSystem,
      harbor,
      oldHarbor: harborBuilt,
      boat: harborBuilt.landmarks.boat,
      moebius: moebiusPack.moebius,
      abandonedGate: gatePack.abandonedGate,
      gatePods: gatePack.gatePods, // 叹息之门泡形飞行器 ×3
      gateHaulers: gatePack.gateHaulers, // 叹息之门重型运输艇 ×3
      bubblePods: moebiusPack.bubblePods,
      citySeaLake: moebiusPack.citySeaLake,
      crystalMotherPort,
      citadelRange: citadelPack.citadelRange,
      odysseyCitadel: citadelPack.odysseyCitadel,
      canalJunctionCitadel: traffic.canalJunctionCitadel,
      canalJunctionBox: traffic.canalJunctionBox,
      canalJunctionStorage: traffic.canalJunctionStorage,
      airship: skyPack.airship,
      flock: moebiusPack.flock,
      gateBirdVortex: gatePack.gateBirdVortex,
      highlandGateFlock: gatePack.highlandGateFlock,
      birdVortex: gatePack.gateBirdVortex,
      terraceBirds: citadelPack.terraceBirds,
      hallFlock: moebiusPack.hallFlock,
      escort: skyPack.escort,
      aircraftSquad: skyPack.aircraftSquad,
      tripleGateScoutAircraft,
      scoutDefense,
      saihojiPhalanx: combatPack.saihojiPhalanx,
      vanguardHaulers: combatPack.vanguardHaulers,
      vanguardSquad: combatPack.vanguardSquad,
      tacticalGraph: combatPack.tacticalGraph,
      mossSaihoji,
      moebiusSwamp: skyPack.moebiusSwamp,
      canal: traffic.canalSys,
      canalBoats: traffic.canalBoats,
      waterRouteFleet: traffic.waterRouteFleet,
      canalLakeLink: traffic.canalLakeLink,
      mossSwamp,
      harborLogistics: harborBuilt.logistics || null,
      v4Runtime: citadelPack.v4Runtime,
      planetV8,
      officialOceanOcclusion,
    };

    const state = {
      scene,
      R,
      // The per-frame updater consumes this state, not messengerLandmarks.
      // Without the runtime here uTime remains zero on the ocean and shore.
      planetV8,
      camp,
      platforms,
      clouds,
      moonLake, // 月亮 + 涟漪 / 涉水水花 / 倒影的逐帧（updateIsland → updateLakeFx）
      tramSystem,
      vanguardAssault: combatPack.vanguardAssault, // 控制台可经 __tm 句柄驱动验收
      canalBoats: traffic.canalBoats,
      waterRouteFleet: traffic.waterRouteFleet,
      canalSys: traffic.canalSys,
      canalJunctionBox: traffic.canalJunctionBox,
      canalJunctionCitadel: traffic.canalJunctionCitadel,
      harborBuilt,
      bookshopFactoryBase,
      canalLakeLink: traffic.canalLakeLink,
      bubblePods: moebiusPack.bubblePods,
      citySeaLake: moebiusPack.citySeaLake,
      citadelRange: citadelPack.citadelRange,
      odysseyCitadel: citadelPack.odysseyCitadel,
      v4Runtime: citadelPack.v4Runtime,
      aircraftSquad: skyPack.aircraftSquad,
      tripleGateScoutAircraft,
      scoutDefense,
      saihojiPhalanx: combatPack.saihojiPhalanx,
      vanguardSquad: combatPack.vanguardSquad, // 先锋重甲兵中队
      vanguardAssault: combatPack.vanguardAssault, // 到场—作战—撤离任务状态机
      combatPack,
      airship: skyPack.airship,
      airshipAnchor: skyPack.airshipAnchor,
      moebius: moebiusPack.moebius,
      gateBirdVortex: gatePack.gateBirdVortex,
      highlandGateFlock: gatePack.highlandGateFlock,
      gatePods: gatePack.gatePods,
      gateHaulers: gatePack.gateHaulers,
      terraceBirds: citadelPack.terraceBirds,
      flock: moebiusPack.flock,
      hallFlock: moebiusPack.hallFlock,
      escort: skyPack.escort,
      officialOceanOcclusion,
      swampBgm: createSwampBgmState(),
    };

    yield '信使主岛已构建，正在连接玩法…';
    return {
      id: "messenger",
      platforms,
      hills,
      clouds,
      moonLake,
      colliders,
      morrisIsland,
      landmarks: messengerLandmarks,
      vanguardAssault: combatPack.vanguardAssault, // 苔庭之战任务（调试/验收可驱动）
      update(dt, t, runtime) {
        updateMessengerIsland(state, dt, t, runtime);
        morrisIsland.update(dt,t);
      },
      debug: { playZone, camp, farSide, harbor },
    };
  },
};
