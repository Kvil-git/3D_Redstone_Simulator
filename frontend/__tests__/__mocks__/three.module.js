// Mock for three.module.js used in frontend tests

class Vector3 {
    constructor(x = 0, y = 0, z = 0) {
        this.x = x;
        this.y = y;
        this.z = z;
    }
    set(x, y, z) {
        this.x = x;
        this.y = y;
        this.z = z;
        return this;
    }
    applyAxisAngle() {
        return this;
    }
}

class Object3D {
    constructor() {
        this.position = new Vector3();
        this.rotation = { x: 0, y: 0, z: 0 };
        this.children = [];
    }
    add(child) {
        this.children.push(child);
    }
}

class Color {
    constructor(color) {
        if (typeof color === 'number') {
            this.hex = color;
        } else if (color instanceof Color) {
            this.hex = color.hex;
        }
    }
}

class BufferGeometry {
    setAttribute() {}
}

class BufferAttribute {
    constructor(array, itemSize) {
        this.array = array;
        this.itemSize = itemSize;
    }
}

class LineBasicMaterial {
    constructor(params) {
        this.color = params?.color;
        this.linewidth = params?.linewidth;
    }
}

class LineSegments {
    constructor(geometry, material) {
        this.geometry = geometry;
        this.material = material;
        this.position = new Vector3();
        this.scale = new Vector3(1, 1, 1);
    }
}

class Group {
    constructor() {
        this.children = [];
        this.position = new Vector3();
        this.rotation = { x: 0, y: 0, z: 0 };
        this.scale = new Vector3(1, 1, 1);
    }
    add(child) {
        this.children.push(child);
    }
}

class BoxGeometry {
    constructor(w, h, d) {
        this.w = w;
        this.h = h;
        this.d = d;
    }
}

class EdgesGeometry {
    constructor(geometry) {
        this.geometry = geometry;
    }
}

class Ray {
    constructor(origin, direction) {
        this.origin = origin;
        this.direction = direction;
    }
    intersectTriangle() {
        return null;
    }
}

class PerspectiveCamera {
    constructor(fov, aspect, near, far) {
        this.fov = fov;
        this.aspect = aspect;
        this.near = near;
        this.far = far;
        this.position = new Vector3();
        this.rotation = { x: 0, y: 0, z: 0 };
    }
}

class Scene {
    constructor() {
        this.children = [];
    }
    add(child) {
        this.children.push(child);
    }
}

class WebGLRenderer {
    constructor() {}
    setSize() {}
    setClearColor() {}
    render() {}
}

class ShaderMaterial {
    constructor(params) {
        this.uniforms = params?.uniforms || {};
        this.vertexShader = params?.vertexShader;
        this.fragmentShader = params?.fragmentShader;
        this.transparent = params?.transparent;
        this.side = 0;
    }
}

class MeshLambertMaterial {
    constructor(params) {
        this.map = params?.map;
        this.color = params?.color;
    }
}

class Texture {
    constructor() {
        this.wrapS = 0;
        this.wrapT = 0;
        this.magFilter = 0;
        this.minFilter = 0;
        this.generateMipmaps = false;
    }
    clone() {
        const t = new Texture();
        t.wrapS = this.wrapS;
        t.wrapT = this.wrapT;
        t.magFilter = this.magFilter;
        t.minFilter = this.minFilter;
        return t;
    }
}

class TextureLoader {
    constructor() {
        this._manager = null;
    }
    load(url, onLoad, onProgress, onError) {
        if (onLoad) onLoad(new Texture());
        return new Texture();
    }
    loadAsync(url) {
        return Promise.resolve(new Texture());
    }
}

class Mesh {
    constructor(geometry, material) {
        this.geometry = geometry;
        this.material = material;
        this.position = new Vector3();
        this.rotation = { x: 0, y: 0, z: 0 };
        this.scale = new Vector3(1, 1, 1);
    }
}

class PlaneBufferGeometry {
    constructor(w, h) {
        this.w = w;
        this.h = h;
    }
}

class AmbientLight {
    constructor(color, intensity) {
        this.color = color;
        this.intensity = intensity;
    }
}

class DirectionalLight {
    constructor(color, intensity) {
        this.color = color;
        this.intensity = intensity;
        this.position = new Vector3();
    }
}

export {
    Vector3,
    Object3D,
    Color,
    BufferGeometry,
    BufferAttribute,
    LineBasicMaterial,
    LineSegments,
    Group,
    BoxGeometry,
    EdgesGeometry,
    Ray,
    PerspectiveCamera,
    Scene,
    WebGLRenderer,
    ShaderMaterial,
    MeshLambertMaterial,
    Texture,
    TextureLoader,
    Mesh,
    PlaneBufferGeometry,
    AmbientLight,
    DirectionalLight,
};

export default {
    Vector3,
    Object3D,
    Color,
    BufferGeometry,
    BufferAttribute,
    LineBasicMaterial,
    LineSegments,
    Group,
    BoxGeometry,
    EdgesGeometry,
    Ray,
    PerspectiveCamera,
    Scene,
    WebGLRenderer,
    ShaderMaterial,
    MeshLambertMaterial,
    Texture,
    TextureLoader,
    Mesh,
    PlaneBufferGeometry,
    AmbientLight,
    DirectionalLight,
    RepeatWrapping: 1000,
    ClampToEdgeWrapping: 1001,
    NearestFilter: 1002,
    LinearFilter: 1003,
    FrontSide: 0,
    BackSide: 1,
    DoubleSide: 2,
};
