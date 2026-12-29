import React, { useEffect, useMemo, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  Edge,
  Handle,
  MarkerType,
  MiniMap,
  Node,
  NodeProps,
  Position,
  ReactFlow,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { BriefProject, IntentNode } from '../types/briefaura';
import { PIXEL_IMAGES } from './PixelArt';

interface IntentMapViewProps {
  project: BriefProject;
}

const KIND_STYLE: Record<IntentNode['kind'], { bg: string; label: string }> = {
  statement: { bg: '#FFE45E', label: 'CLIENT STATEMENT' },
  goal: { bg: '#A6D900', label: 'BUSINESS GOAL' },
  feature: { bg: '#C8F4F9', label: 'PROPOSED FEATURE' },
  confirmation: { bg: '#FF70B5', label: 'NEEDS CONFIRM' },
  technical: { bg: '#C8F4F9', label: 'TECH NEED' },
  constraint: { bg: '#FF8500', label: 'CONSTRAINT' },
  risk: { bg: '#F52232', label: 'RISK' },
};

type PixelNodeData = {
  nodeData: IntentNode;
  isSelected: boolean;
};

const PixelFlowNode: React.FC<NodeProps> = ({ data }) => {
  const { nodeData, isSelected } = data as PixelNodeData;
  const meta = KIND_STYLE[nodeData.kind] || KIND_STYLE.feature;
  const darkText = nodeData.kind !== 'risk';

  return (
    <div
      className={`w-[220px] bg-white pixel-border transition-shadow ${
        isSelected ? 'pixel-shadow-lg ring-2 ring-[#F52232]' : 'pixel-shadow-sm'
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!w-2.5 !h-2.5 !rounded-none !bg-[#111111] !border-0"
      />
      <div
        className="px-2.5 py-1 border-b-2 border-[#111111] font-pixel text-[7px] tracking-wider"
        style={{
          backgroundColor: meta.bg,
          color: darkText ? '#111111' : '#FFFFFF',
        }}
      >
        {meta.label}
      </div>
      <div className="p-2.5">
        <div className="font-bold text-[12px] leading-snug text-[#111111]">
          {nodeData.label}
        </div>
        <div className="text-[11px] text-[#444444] mt-1 line-clamp-2 leading-snug">
          {nodeData.summary}
        </div>
      </div>
      <Handle
        type="source"
        position={Position.Right}
        className="!w-2.5 !h-2.5 !rounded-none !bg-[#111111] !border-0"
      />
    </div>
  );
};

const nodeTypes = { pixelNode: PixelFlowNode };

export const IntentMapView: React.FC<IntentMapViewProps> = ({ project }) => {
  const [selectedId, setSelectedId] = useState<string | null>(
    project.intentNodes[0]?.id || null
  );

  useEffect(() => {
    setSelectedId(project.intentNodes[0]?.id || null);
  }, [project.id]);

  const flowNodes: Node[] = useMemo(() => {
    const colOffsets: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0 };
    return project.intentNodes.map((n) => {
      const col = Math.max(0, Math.min(3, n.column));
      const row = colOffsets[col] ?? 0;
      colOffsets[col] = row + 1;
      return {
        id: n.id,
        type: 'pixelNode',
        position: { x: col * 290, y: row * 145 },
        data: { nodeData: n, isSelected: n.id === selectedId },
      };
    });
  }, [project.intentNodes, selectedId]);

  const flowEdges: Edge[] = useMemo(
    () =>
      project.intentEdges.map((e, idx) => {
        const active =
          selectedId && (e.from === selectedId || e.to === selectedId);
        return {
          id: `e-${e.from}-${e.to}-${idx}`,
          source: e.from,
          target: e.to,
          type: 'smoothstep',
          animated: Boolean(active),
          label: e.label || undefined,
          labelStyle: { fontSize: 10, fontWeight: 700, fill: '#111111' },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: active ? '#F52232' : '#111111',
          },
          style: {
            stroke: active ? '#F52232' : '#111111',
            strokeWidth: active ? 2.5 : 1.75,
          },
        };
      }),
    [project.intentEdges, selectedId]
  );

  const selectedNode =
    project.intentNodes.find((n) => n.id === selectedId) ||
    project.intentNodes[0] ||
    null;

  const discovery = project.intentDiscovery;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="pixel-border pixel-shadow bg-[#1668FA] text-white p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img
            src={PIXEL_IMAGES.intentMap}
            alt="Intent mapping pixel workspace"
            referrerPolicy="no-referrer"
            className="hidden sm:block w-24 h-16 object-contain pixel-border bg-[#1668FA] pixel-crisp shrink-0"
          />
          <div>
            <p className="font-pixel text-[9px] text-[#FFE45E] mb-1.5">
              03 / CLIENT INTENT MAPPING · REACT FLOW
            </p>
            <h2 className="font-pixel text-[15px] sm:text-[18px] leading-snug">
              STATEMENT → GOAL → FEATURE → CONFIRM
            </h2>
            <p className="text-sm text-white/90 mt-1">
              Drag, zoom, and click any node in the React Flow canvas to trace business intent to deliverables.
            </p>
          </div>
        </div>
        <div className="font-mono-tech text-xs bg-[#111111] px-3 py-2 pixel-border shrink-0">
          {project.intentNodes.length} nodes · {project.intentEdges.length} links
        </div>
      </div>

      {/* Column Legend */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 text-center font-pixel text-[8px]">
        {[
          { label: '01 STATEMENT', bg: '#FFE45E' },
          { label: '02 BUSINESS GOAL', bg: '#A6D900' },
          { label: '03 PROPOSED FEATURE', bg: '#C8F4F9' },
          { label: '04 NEEDS CONFIRM', bg: '#FF70B5' },
        ].map((item) => (
          <div
            key={item.label}
            className="pixel-border py-2 text-[#111111]"
            style={{ backgroundColor: item.bg }}
          >
            {item.label}
          </div>
        ))}
      </div>

      {/* React Flow Canvas + Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-9 pixel-border pixel-shadow bg-white h-[500px] overflow-hidden">
          {flowNodes.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-2">
              <p className="font-pixel text-[11px] text-[#111111]">NO INTENT NODES YET</p>
              <p className="text-sm text-[#555555] max-w-md">
                Re-run project discovery on a detailed brief to populate the interactive statement-to-feature map.
              </p>
            </div>
          ) : (
            <ReactFlow
              nodes={flowNodes}
              edges={flowEdges}
              nodeTypes={nodeTypes}
              onNodeClick={(_, node) => setSelectedId(node.id)}
              fitView
              fitViewOptions={{ padding: 0.2 }}
              minZoom={0.4}
              maxZoom={1.6}
            >
              <Background
                variant={BackgroundVariant.Dots}
                gap={18}
                size={1.2}
                color="#999999"
              />
              <MiniMap
                nodeColor={(n) => {
                  const d = n.data as PixelNodeData;
                  return KIND_STYLE[d?.nodeData?.kind]?.bg || '#FFFFFF';
                }}
                maskColor="rgba(17,17,17,0.12)"
                className="!border-2 !border-[#111111] !rounded-none"
              />
              <Controls className="!border-2 !border-[#111111] !rounded-none !shadow-none" />
            </ReactFlow>
          )}
        </div>

        {/* Node Inspector */}
        <aside className="xl:col-span-3 pixel-border pixel-shadow bg-white p-5 flex flex-col">
          <div className="font-pixel text-[9px] text-[#111111] border-b-2 border-[#111111] pb-2.5 mb-4">
            NODE INSPECTOR
          </div>
          {selectedNode ? (
            <div className="space-y-4">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span
                    className="inline-block w-3 h-3 pixel-border"
                    style={{
                      backgroundColor:
                        KIND_STYLE[selectedNode.kind]?.bg || '#FFE45E',
                    }}
                  />
                  <span className="font-mono-tech text-[11px] uppercase text-[#444444]">
                    {KIND_STYLE[selectedNode.kind]?.label || selectedNode.kind}
                  </span>
                </div>
                <h3 className="font-bold text-[16px] text-[#111111] leading-snug">
                  {selectedNode.label}
                </h3>
              </div>
              <p className="text-[13px] text-[#333333] leading-relaxed">
                {selectedNode.summary}
              </p>
              <div className="bg-[#FAF9F5] pixel-border p-3 text-[13px] text-[#222222] leading-relaxed">
                {selectedNode.details}
              </div>

              <div>
                <div className="font-pixel text-[8px] text-[#555555] mb-2">
                  CONNECTED NODES
                </div>
                <div className="space-y-1.5">
                  {project.intentEdges
                    .filter(
                      (e) =>
                        e.from === selectedNode.id || e.to === selectedNode.id
                    )
                    .map((e, i) => {
                      const otherId =
                        e.from === selectedNode.id ? e.to : e.from;
                      const other = project.intentNodes.find(
                        (n) => n.id === otherId
                      );
                      if (!other) return null;
                      return (
                        <button
                          key={`${otherId}-${i}`}
                          type="button"
                          onClick={() => setSelectedId(otherId)}
                          className="w-full text-left text-xs px-2.5 py-1.5 pixel-border bg-white hover:bg-[#FFE45E] flex items-center justify-between cursor-pointer"
                        >
                          <span className="truncate font-semibold">
                            {other.label}
                          </span>
                          <span className="font-mono-tech text-[10px] ml-2 shrink-0">
                            {e.from === selectedNode.id ? '→' : '←'}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-sm text-[#555555]">
              Click any node on the React Flow map to inspect its details.
            </p>
          )}
        </aside>
      </div>

      {/* Structured Client Intent Discovery Matrix */}
      {discovery && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="pixel-border pixel-shadow bg-white p-4">
            <div className="font-pixel text-[8px] text-[#F52232] mb-2">
              CORE BUSINESS PROBLEM
            </div>
            <p className="text-sm text-[#222222] leading-relaxed">
              {discovery.coreProblem}
            </p>
          </div>
          <div className="pixel-border pixel-shadow bg-white p-4">
            <div className="font-pixel text-[8px] text-[#397BFF] mb-2">
              TARGET AUDIENCE
            </div>
            <p className="text-sm text-[#222222] leading-relaxed">
              {discovery.targetAudience}
            </p>
          </div>
          <div className="pixel-border pixel-shadow bg-white p-4">
            <div className="font-pixel text-[8px] text-[#111111] mb-2">
              PRIMARY OBJECTIVES
            </div>
            <ul className="text-sm text-[#222222] space-y-1">
              {discovery.primaryObjectives.map((item, i) => (
                <li key={i}>• {item}</li>
              ))}
            </ul>
          </div>
          <div className="pixel-border pixel-shadow bg-white p-4">
            <div className="font-pixel text-[8px] text-[#16A34A] mb-2">
              EXPECTED OUTCOMES
            </div>
            <ul className="text-sm text-[#222222] space-y-1">
              {discovery.expectedOutcomes.map((item, i) => (
                <li key={i}>• {item}</li>
              ))}
            </ul>
          </div>
          <div className="pixel-border pixel-shadow bg-white p-4">
            <div className="font-pixel text-[8px] text-[#FF8500] mb-2">
              POSSIBLE FUNCTIONALITIES
            </div>
            <ul className="text-sm text-[#222222] space-y-1">
              {discovery.possibleFunctionalities.map((item, i) => (
                <li key={i}>• {item}</li>
              ))}
            </ul>
          </div>
          <div className="pixel-border pixel-shadow bg-[#FAF9F5] p-4">
            <div className="font-pixel text-[8px] text-[#FF70B5] mb-2">
              UNCONFIRMED ASSUMPTIONS
            </div>
            <ul className="text-sm text-[#222222] space-y-1">
              {discovery.unconfirmedAssumptions.map((item, i) => (
                <li key={i}>? {item}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};
