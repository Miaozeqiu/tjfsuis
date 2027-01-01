# Responsive volumes

Adapted from [GTL-Render-VolumetricSmoke](https://github.com/RudAns/GTL-Render-VolumetricSmoke/tree/4b87fce5b7ad3ec7864260797103623dd4b9c231) by RudAns, MIT. See [license](LICENSE.txt). This is the open community implementation, independent of Valve and UE's runtime. No original game shaders, textures, binaries, or UE assets are distributed by this port.

The fixed grid, distance buckets, event curves and light integration correspond to SLVoxel.cpp, SLSmoke.cpp, SLSmokeManager.cpp and SmokeLab.usf. World coordinates here are in metres and Y points up. The players and opaque world share the same depth buffer. The standalone demo fills a local grid and simulates events at 64 Hz. See the [demo guide](../../../docs/real-match-effects.md) for controls and tests.
