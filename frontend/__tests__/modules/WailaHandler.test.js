import { describe, it, expect, beforeEach } from '@jest/globals';
import { Show_Waila } from '../../src/modules/WailaHandler.js';

describe('Show_Waila', () => {
    beforeEach(() => {
        document.body.innerHTML = '';
    });

    it('should create a div in document.body', () => {
        Show_Waila('test text');
        const divs = document.body.querySelectorAll('div');
        expect(divs.length).toBe(1);
    });

    it('should set text content on the div', () => {
        Show_Waila('test text');
        const div = document.body.querySelector('div');
        expect(div.textContent).toBe('test text');
    });

    it('should return early if text is empty string', () => {
        Show_Waila('');
        expect(document.body.children.length).toBe(0);
    });

    it('should return early if text is null', () => {
        Show_Waila(null);
        expect(document.body.children.length).toBe(0);
    });

    it('should return early if text is undefined', () => {
        Show_Waila(undefined);
        expect(document.body.children.length).toBe(0);
    });

    it('should apply the correct styles', () => {
        Show_Waila('test');
        const div = document.body.querySelector('div');
        const style = div.getAttribute('style');
        expect(style).toContain('display: grid');
        expect(style).toContain('position: fixed');
        expect(style).toContain('top: 0');
        expect(style).toContain('left: 50%');
        expect(style).toContain('transform: translateX(-50%)');
        expect(style).toContain('z-index: 1000');
        expect(style).toContain('background: #181316');
    });
});
