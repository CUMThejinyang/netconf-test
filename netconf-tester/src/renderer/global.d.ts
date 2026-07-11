/**
 * 渲染层全局类型声明
 */

import type { NetconfApi } from '../../preload'

declare global {
  interface Window {
    netconf: NetconfApi
  }
}

export {}
