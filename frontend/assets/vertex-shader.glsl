precision lowp float;

uniform float time;

attribute vec3 instancePosition;
attribute vec2 instanceTile;
attribute vec3 instanceVisual;

varying vec2 vUv;
varying float vLightness;
varying float aoChannel;
// varying vec2 vRelativeUv;
varying vec2 vAO;

#define PI_HALF_HALF 0.7853981633974483
#define ATLAS_PIXEL_SIZE 144.0
#define IMAGE_TILE_SIZE 8.0

mat4 translateXYZ(vec3 v) {
	return mat4(
		1.0, 0.0, 0.0, 0.0,
		0.0, 1.0, 0.0, 0.0,
		0.0, 0.0, 1.0, 0.0,
		v.x, v.y, v.z, 1.0
	);
}

mat4 rotateXYZ(vec3 v) {
	return mat4(
		1.0,		0,			0,			0,
		0, 			cos(v.x),	-sin(v.x),	0,
		0, 			sin(v.x),	cos(v.x),	0,
		0,			0,			0, 			1
	) * mat4(
		cos(v.z),	-sin(v.z),	0,			0,
		sin(v.z),	cos(v.z),	0,			0,
		0,			0,			1,			0,
		0,			0,			0,			1
	) * mat4(
		cos(v.y),	0,			sin(v.y),	0,
		0,			1.0,		0,			0,
		-sin(v.y),	0,			cos(v.y),	0,
		0, 			0,			0,			1
	);
}

void main() {
// 	vRelativeUv = uv;

	// Each tile slot is 18px in the 144px atlas (16px content + 1px border on each side).
	// Map face uv to exactly 16px of content + 1px of bottom/right border.
	// Canvas y=0 is top, GL UV y=0 is bottom — flip y.
	vec2 tileOrigin = vec2(
		(1.0 + instanceTile.x * 18.0) / ATLAS_PIXEL_SIZE,
		(ATLAS_PIXEL_SIZE - 1.0 - instanceTile.y * 18.0) / ATLAS_PIXEL_SIZE
	);
	vUv = tileOrigin + vec2(uv.x * 16.0, (uv.y - 1.0) * 16.0) / ATLAS_PIXEL_SIZE;

	vLightness = instanceVisual.y;

	// The AO texture is 256x128 (16x8 tiles of 16px each), processed
	// by _Copy_To_Canvas_With_Margin which places tiles at (1+col*18, 1+row*18).
	// The occlusion ID encodes 8 neighbor bits → indexed into 14x7 tiles.
	#define AO_TEX_W 256.0
	#define AO_TEX_H 128.0
	vec2 aoTile = vec2(mod(mod(instanceVisual.z, 98.0), 14.0), floor(mod(instanceVisual.z, 98.0) / 14.0));
	// Show left half of AO tile (8 of 16 px) — original design used half-width.
	vAO.x = (1.0 + aoTile.x * 18.0 + uv.x * 8.0) / AO_TEX_W;
	vAO.y = (AO_TEX_H - 1.0 - aoTile.y * 18.0 - uv.y * 16.0) / AO_TEX_H;
	aoChannel = floor(instanceVisual.z / 98.0);
	//vAO = topLeftOrigin + vec2(0.0, 0.0);

	vec3 pos = position + instancePosition;

	mat4 toCenter = translateXYZ(-instancePosition);
	mat4 fromCenter = translateXYZ(instancePosition);

	vec3 rot = vec3(mod(instanceVisual.x, 10.0) - 4.0, mod(floor(instanceVisual.x / 10.0), 10.0) - 4.0, mod(floor(instanceVisual.x / 100.0), 10.0) - 4.0);

	mat4 transformation = fromCenter * rotateXYZ(PI_HALF_HALF * rot) * toCenter;

	vec4 resultPos = transformation * vec4(pos, 1.0);
	gl_Position = projectionMatrix * modelViewMatrix * resultPos * 0.1;
}