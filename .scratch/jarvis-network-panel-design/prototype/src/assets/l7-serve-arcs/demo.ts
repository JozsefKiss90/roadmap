/** What the L7 asset pages draw from: the meta context of the mock dataset, and its scene nodes (mock state, Catalogued Dim). */
import mock from '../../data/mock.json' with { type: 'json' };
import { metaContext, type MetaData } from '../../meta/context.ts';

export const DEMO = metaContext(mock as unknown as MetaData);
export const MOCK_NODES = DEMO.sceneNodes('mock', 'dim', '');
/** An implemented tool with a wide neighbourhood (7 one-hop, 50 two-hop pairs). */
export const SAMPLE_TOOL = 'tool:gas-town';
/** A need served by many tools. */
export const SAMPLE_NEED = 'N23';
/** A cluster at both ends of cross-references. */
export const SAMPLE_CLUSTER = '2E';
