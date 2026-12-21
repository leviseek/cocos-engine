import '../../cocos/2d';
import { Sprite } from '../../cocos/2d/components';
import { Batcher2D } from '../../cocos/2d/renderer/batcher-2d';
import { Node } from '../../cocos/scene-graph/node';
import { director, Scene } from '../../exports/base';
import { CCObject } from '../../cocos/core/data/object';

describe('九宫格精灵的顶点回收', () => {
    beforeAll(() => {
        if (!director.root!.batcher2D) director.root!['_batcher'] = new Batcher2D(director.root!);
        director.runSceneImmediate(new Scene('test'));
    });

    test('从未激活的精灵销毁时归还顶点块，不触发生命周期回调', () => {
        const node = new Node();
        node.active = false;
        director.getScene()!.addChild(node);
        const sprite = node.addComponent(Sprite)!;
        sprite.type = Sprite.Type.SLICED;
        const data = sprite.renderData!;
        const chunk = data.chunk;
        expect(chunk.vb.byteLength).toBeGreaterThan(0);
        const recycle = jest.spyOn(data['_accessor'], 'recycleChunk');
        const onDestroy = jest.spyOn(sprite, 'onDestroy');
        try {
            node.destroy();
            node.destroy();
            CCObject._deferredDestroy();
            expect(onDestroy).not.toHaveBeenCalled();
            expect(recycle.mock.calls[0]?.[0]).toBe(chunk);
            expect(recycle).toHaveBeenCalledTimes(1);
            expect(sprite.renderData).toBeNull();
        } finally {
            recycle.mockRestore();
            onDestroy.mockRestore();
        }
    });

    test('首次显示后禁用再销毁，顶点块只归还一次', () => {
        const node = new Node();
        node.active = false;
        director.getScene()!.addChild(node);
        const sprite = node.addComponent(Sprite)!;
        sprite.type = Sprite.Type.SLICED;
        const data = sprite.renderData!;
        const chunk = data.chunk;
        const recycle = jest.spyOn(data['_accessor'], 'recycleChunk');
        const onDestroy = jest.spyOn(sprite, 'onDestroy');
        try {
            node.active = true;
            expect(sprite.renderData!.chunk).toBe(chunk);
            expect(recycle).not.toHaveBeenCalled();
            node.active = false;
            expect(recycle.mock.calls[0]?.[0]).toBe(chunk);
            node.destroy();
            CCObject._deferredDestroy();
            expect(recycle).toHaveBeenCalledTimes(1);
            expect(onDestroy).toHaveBeenCalledTimes(1);
        } finally {
            recycle.mockRestore();
            onDestroy.mockRestore();
        }
    });
});
