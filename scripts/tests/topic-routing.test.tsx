import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Window } from 'happy-dom';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { LearningLayout } from '../../src/pages/LearningLayout';
import { OverviewPage } from '../../src/pages/OverviewPage';
import { TopicStructurePage } from '../../src/pages/TopicStructurePage';
import {
  BACKEND_API_BASE_URL, MYSQL_BACKEND_API_BASE_URL,
  getBackendApiBaseUrl, getBackendOrigin, isDemoMode, withDemoMode,
} from '../../src/data/backendHealth';
import { getGoogleSignInUrl } from '../../src/data/auth';
import { TopicIndexRedirect } from '../../src/pages/TopicIndexRedirect';
import {
  isTopicKnowledgePath,
  topicFromPathname,
  topicKnowledgePath,
  topicOverviewPath,
} from '../../src/data/topicRoutes';
import { LanguageProvider } from '../../src/state/LanguageContext';

const topics = ['java', 'spring', 'react'].map((slug, index) => ({
  id: index + 1, slug, code: slug.toUpperCase(), name: slug.toUpperCase(),
  description: `${slug} from database`, iconSvg: '<svg/>', status: 'AVAILABLE', sortOrder: index,
  category: { id: 1, code: 'BACKEND', name: 'Backend', sortOrder: 0 },
}));

const moduleByTopic: Record<string, { nodeKey: string; slug: string }> = {
  java: { nodeKey: 'JAVA_EXAMPLE', slug: 'java-example' },
  spring: { nodeKey: 'SPRING_BOOT_FUNDAMENTALS', slug: 'spring-boot-fundamentals' },
  react: { nodeKey: 'REACT_FUNDAMENTALS', slug: 'react-fundamentals' },
};

function PathProbe() {
  const location = useLocation();
  return <output data-testid="pathname">{`${location.pathname}${location.search}${location.hash}`}</output>;
}

async function withApp(path: string, verify: (host: HTMLElement) => Promise<void>) {
  const browser = new Window({ url: 'http://localhost:5173' });
  const globals = {
    window: browser, document: browser.document, navigator: browser.navigator,
    HTMLElement: browser.HTMLElement, Event: browser.Event, DOMParser: browser.DOMParser,
    MutationObserver: browser.MutationObserver, ResizeObserver: class { observe() {} disconnect() {} },
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  const previous = Object.fromEntries(Object.keys(globals).map((key) =>
    [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const [key, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }

  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url === `${BACKEND_API_BASE_URL}/topics`) {
      return new Response(JSON.stringify(topics), { status: 200 });
    }
    const structureId = /^https:\/\/api\.nguyendodinhphuong\.name\.vn\/api\/v1\/topics\/(\d+)\/structure$/.exec(url)?.[1];
    if (structureId) {
      const topic = topics.find((candidate) => candidate.id === Number(structureId));
      if (!topic) return new Response('Missing Topic', { status: 404 });
      const module = moduleByTopic[topic.slug];
      return new Response(JSON.stringify({ version: 1, root: {
        id: `topic:${topic.id}`, name: topic.name, kind: 'GROUP', children: [{
          id: module.nodeKey, nodeKey: module.nodeKey, slug: module.slug,
          name: module.slug, kind: 'MODULE', routeId: module.nodeKey, children: [],
        }],
      } }), { status: 200 });
    }
    throw new Error(`Unexpected request: ${url}`);
  }) as typeof fetch;

  const host = browser.document.createElement('div');
  browser.document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(
      <LanguageProvider>
        <MemoryRouter initialEntries={[path]}>
          <PathProbe />
          <Routes>
            <Route path="/learning/:topicSlug" element={<LearningLayout />}>
              <Route index element={<TopicIndexRedirect />} />
              <Route path="overview" element={<OverviewPage />} />
              <Route path="knowledge" element={<TopicStructurePage />} />
              <Route path="knowledge/:moduleSlug" element={<TopicStructurePage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </LanguageProvider>,
    ));
    await verify(host);
  } finally {
    await act(async () => root.unmount());
    await browser.happyDOM.abort();
    globalThis.fetch = originalFetch;
    for (const [key, descriptor] of Object.entries(previous)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
}

const pathOf = (host: HTMLElement) => host.querySelector('[data-testid="pathname"]')?.textContent;

test('demoMode presence selects MySQL for all API and OAuth requests', () => {
  assert.equal(getBackendApiBaseUrl(''), BACKEND_API_BASE_URL);
  assert.equal(getBackendApiBaseUrl('?tab=knowledge'), BACKEND_API_BASE_URL);
  for (const search of ['?demoMode', '?demoMode=', '?demoMode=false', '?tab=knowledge&demoMode']) {
    assert.equal(isDemoMode(search), true);
    assert.equal(getBackendApiBaseUrl(search), MYSQL_BACKEND_API_BASE_URL);
    assert.equal(getBackendOrigin(search), new URL(MYSQL_BACKEND_API_BASE_URL).origin);
    assert.equal(getGoogleSignInUrl(search), 'https://api-demo.nguyendodinhphuong.name.vn/oauth2/authorization/google');
  }
  assert.equal(getGoogleSignInUrl(''), 'https://api.nguyendodinhphuong.name.vn/oauth2/authorization/google');
});

test('internal navigation preserves presence-only demoMode and unrelated params', () => {
  assert.equal(withDemoMode('/learning/java/knowledge', '?demoMode'), '/learning/java/knowledge?demoMode');
  assert.equal(withDemoMode('/learning?tab=knowledge#part1', '?demoMode=false'), '/learning?tab=knowledge&demoMode#part1');
  assert.equal(withDemoMode('/learning?demoMode&tab=reference', '?demoMode'), '/learning?demoMode&tab=reference');
  assert.equal(withDemoMode('/learning', '?tab=knowledge'), '/learning');
});

test('topic route helpers preserve topic slug and reject malformed paths', () => {
  assert.equal(topicOverviewPath('nextjs'), '/learning/nextjs/overview');
  assert.equal(topicKnowledgePath('spring', 'spring-boot-fundamentals'), '/learning/spring/knowledge/spring-boot-fundamentals');
  assert.equal(topicFromPathname('/learning/react/overview'), 'react');
  assert.equal(topicFromPathname('/learning/react/knowledge/JAVA_EXAMPLE'), 'react');
  assert.equal(topicFromPathname('/learning/%XX/knowledge'), null);
  assert.equal(isTopicKnowledgePath('/learning/react/knowledge/JAVA_EXAMPLE'), true);
  assert.equal(isTopicKnowledgePath('/learning'), false);
});

test('Spring/React overview loads the matching topic from database', async () => {
  for (const slug of ['spring', 'react']) {
    await withApp(`/learning/${slug}/overview`, async (host) => {
      assert.equal(pathOf(host), `/learning/${slug}/overview`);
      assert.match(host.textContent ?? '', new RegExp(`${slug} from database`));
      assert.equal(host.querySelector<HTMLAnchorElement>('.java-section-nav__tab[href$="/overview"]')?.getAttribute('href'),
        `/learning/${slug}/overview`);
      assert.equal(host.querySelector<HTMLAnchorElement>('.java-section-nav__tab[href$="/knowledge"]')?.getAttribute('href'),
        `/learning/${slug}/knowledge`);
      assert.equal(host.querySelector('.java-section-nav__context')?.textContent, slug.toUpperCase());
    });
  }
});

test('direct Spring Knowledge URL loads only Spring structure using module SLUG', async () => {
  await withApp('/learning/spring/knowledge', async (host) => {
    assert.equal(pathOf(host), '/learning/spring/knowledge/spring-boot-fundamentals');
    assert.ok(host.querySelector('.learning-layout'));
    assert.equal(host.querySelector<HTMLAnchorElement>('.java-section-nav__tab[href$="/overview"]')?.getAttribute('href'),
      '/learning/spring/overview');
    assert.equal(host.querySelector<HTMLAnchorElement>('.java-section-nav__tab[aria-current="page"]')?.getAttribute('href'),
      '/learning/spring/knowledge/spring-boot-fundamentals');
    await act(async () => host.querySelector<HTMLAnchorElement>('.java-section-nav__tab[href$="/overview"]')?.click());
    assert.equal(pathOf(host), '/learning/spring/overview');
    await act(async () => host.querySelector<HTMLAnchorElement>('.java-section-nav__tab[href*="/knowledge"]')?.click());
    assert.equal(pathOf(host), '/learning/spring/knowledge/spring-boot-fundamentals');
  });
});

test('legacy uppercase NODE_KEY route resolves into Java topic and selects a SLUG', async () => {
  await withApp('/learning/JAVA_EXAMPLE?tab=knowledge', async (host) => {
    assert.equal(pathOf(host), '/learning/java/knowledge/java-example?tab=knowledge');
  });
});
