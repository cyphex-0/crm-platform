import {
  GraphQLError,
  Kind,
  type ASTVisitor,
  type DocumentNode,
  type FragmentDefinitionNode,
  type SelectionSetNode,
  type ValidationContext,
} from "graphql";

interface AstMetrics {
  maxDepth: number;
  complexity: number;
}

function measureSelectionSet(
  selectionSet: SelectionSetNode | undefined,
  fragments: ReadonlyMap<string, FragmentDefinitionNode>,
  depth: number,
  visitedFragments: Set<string>,
): AstMetrics {
  if (!selectionSet) {
    return { maxDepth: depth, complexity: 0 };
  }

  let maxDepth = depth;
  let complexity = 0;

  for (const selection of selectionSet.selections) {
    if (selection.kind === Kind.FIELD) {
      const nextDepth = depth + 1;
      const nested = measureSelectionSet(
        selection.selectionSet,
        fragments,
        nextDepth,
        visitedFragments,
      );
      maxDepth = Math.max(maxDepth, nested.maxDepth);
      complexity += 1 + nested.complexity;
    } else if (selection.kind === Kind.INLINE_FRAGMENT) {
      const nested = measureSelectionSet(
        selection.selectionSet,
        fragments,
        depth,
        visitedFragments,
      );
      maxDepth = Math.max(maxDepth, nested.maxDepth);
      complexity += nested.complexity;
    } else if (selection.kind === Kind.FRAGMENT_SPREAD) {
      const fragName = selection.name.value;
      if (visitedFragments.has(fragName)) {
        continue;
      }
      const fragment = fragments.get(fragName);
      if (fragment) {
        visitedFragments.add(fragName);
        const nested = measureSelectionSet(
          fragment.selectionSet,
          fragments,
          depth,
          visitedFragments,
        );
        visitedFragments.delete(fragName);
        maxDepth = Math.max(maxDepth, nested.maxDepth);
        complexity += nested.complexity;
      }
    }
  }

  return { maxDepth, complexity };
}

export function analyzeDocumentLimits(
  document: DocumentNode,
  operationName?: string | null,
): AstMetrics {
  const fragments = new Map<string, FragmentDefinitionNode>();
  for (const def of document.definitions) {
    if (def.kind === Kind.FRAGMENT_DEFINITION) {
      fragments.set(def.name.value, def);
    }
  }

  let maxDepth = 0;
  let totalComplexity = 0;

  for (const def of document.definitions) {
    if (def.kind === Kind.OPERATION_DEFINITION) {
      if (operationName && def.name?.value !== operationName) {
        continue;
      }
      const metrics = measureSelectionSet(def.selectionSet, fragments, 0, new Set());
      maxDepth = Math.max(maxDepth, metrics.maxDepth);
      totalComplexity += metrics.complexity;
    }
  }

  return { maxDepth, complexity: totalComplexity };
}

/**
 * Custom GraphQL AST validation rule enforcing configured query depth and complexity limits.
 */
export function createDepthComplexityValidationRule(limits: {
  maxDepth: number;
  maxComplexity: number;
}): (context: ValidationContext) => ASTVisitor {
  return (context: ValidationContext): ASTVisitor => ({
    Document(node) {
      const { maxDepth, complexity } = analyzeDocumentLimits(node);

      if (maxDepth > limits.maxDepth) {
        context.reportError(
          new GraphQLError(
            `GraphQL query depth (${maxDepth}) exceeds maximum allowed depth (${limits.maxDepth})`,
            {
              nodes: [node],
              extensions: {
                code: "GRAPHQL_DEPTH_LIMIT_EXCEEDED",
              },
            },
          ),
        );
      }

      if (complexity > limits.maxComplexity) {
        context.reportError(
          new GraphQLError(
            `GraphQL query complexity (${complexity}) exceeds maximum allowed complexity (${limits.maxComplexity})`,
            {
              nodes: [node],
              extensions: {
                code: "GRAPHQL_COMPLEXITY_LIMIT_EXCEEDED",
              },
            },
          ),
        );
      }
    },
  });
}
