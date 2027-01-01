cd "$(dirname "$0")/../../.." || exit
d=artifacts/launch-20261226/swamp3
node --import ./$d/local.mjs --experimental-loader ./$d/vendor.mjs --test --test-concurrency=2 tests/world/swamp{BridgeClearance,GroundRayIndex,GroundRayTrajectory,OppositeLandingVisibility,TigerSupport}.test.mjs
