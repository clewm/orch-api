import { useState } from 'react';
import { createPortal } from 'react-dom';

interface Step {
  title: string;
  description: string;
  tab: 'overview' | 'modelGroups' | 'providers' | 'logs' | 'apiKey' | 'settings' | 'stability';
  action?: string;
}

const steps: Step[] = [
  {
    title: '第一步：添加 AI Provider',
    description: '在"Provider管理"中添加你的AI服务提供商（如OpenAI、Claude等），配置API Key和基础URL。',
    tab: 'providers',
    action: '跳转到 Provider 管理',
  },
  {
    title: '第二步：创建模型分组',
    description: '在"模型分组"中创建分组，将多个Provider添加到同一分组，设置权重和优先级。',
    tab: 'modelGroups',
    action: '跳转到 模型分组',
  },
  {
    title: '第三步：配置稳定性和路由',
    description: '开启健康检查和熔断机制，系统会自动监控Provider状态并自动切换。',
    tab: 'stability',
    action: '跳转到 稳定性设置',
  },
  {
    title: '第四步：开始使用',
    description: '配置完成后，使用统一的API地址 http://127.0.0.1:3000/v1/chat/completions 即可调用AI服务。',
    tab: 'overview',
  },
];

interface QuickStartGuideProps {
  onNavigate?: (tab: Step['tab']) => void;
}

export default function QuickStartGuide({ onNavigate }: QuickStartGuideProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [dismissed, setDismissed] = useState(localStorage.getItem('quickStartDismissed') === 'true');

  const handleDismiss = () => {
    setDismissed(true);
    localStorage.setItem('quickStartDismissed', 'true');
    setIsOpen(false);
  };

  const handleReset = () => {
    setDismissed(false);
    setCurrentStep(0);
    localStorage.removeItem('quickStartDismissed');
  };

  const handleNavigate = () => {
    const step = steps[currentStep];
    setIsOpen(false);
    onNavigate?.(step.tab);
  };

  if (dismissed) {
    return (
      <button
        onClick={handleReset}
        className="flex items-center gap-1.5 px-2 py-1 text-xs text-neutral-400 hover:text-white transition-colors"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
        </svg>
        使用手册
      </button>
    );
  }

  return (
    <>
      {/* 手册按钮 */}
      <button
        onClick={() => setIsOpen(true)}
        className="flex items-center gap-1.5 px-2 py-1 text-xs text-neutral-400 hover:text-white transition-colors"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
        </svg>
        使用手册
      </button>

      {/* 引导弹窗 */}
      {isOpen && createPortal(
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50" onClick={() => setIsOpen(false)}>
          <div className="absolute inset-0 flex items-center justify-center p-4">
            <div
              className="bg-neutral-900/95 rounded-2xl p-6 w-full max-w-xl shadow-2xl border border-neutral-800 max-h-[calc(100vh-80px)] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
            {/* 标题栏 */}
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="text-lg font-medium text-white">使用手册</h2>
                <p className="text-sm text-neutral-500 mt-1">跟随以下步骤快速配置你的 AI 网关</p>
              </div>
              <button
                onClick={() => setIsOpen(false)}
                className="text-neutral-500 hover:text-white transition-colors p-1"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* 步骤列表 */}
            <div className="space-y-3">
              {steps.map((step, index) => (
                <div
                  key={index}
                  className={`p-4 rounded-xl border transition-all cursor-pointer ${
                    currentStep === index
                      ? 'border-neutral-600 bg-neutral-800/50'
                      : index < currentStep
                      ? 'border-neutral-800 bg-neutral-900/30'
                      : 'border-neutral-800 bg-neutral-900/20 hover:bg-neutral-800/30'
                  }`}
                  onClick={() => setCurrentStep(index)}
                >
                  <div className="flex items-start gap-4">
                    {/* 步骤指示器 */}
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-sm font-medium ${
                        index < currentStep
                          ? 'bg-emerald-600 text-white'
                          : currentStep === index
                          ? 'bg-white text-neutral-900'
                          : 'bg-neutral-800 text-neutral-500'
                      }`}
                    >
                      {index < currentStep ? (
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                      ) : (
                        <span>{index + 1}</span>
                      )}
                    </div>

                    {/* 内容 */}
                    <div className="flex-1 min-w-0">
                      <h3 className="text-white text-sm font-medium">{step.title}</h3>
                      <p className="text-neutral-500 text-xs mt-1 leading-relaxed">{step.description}</p>

                      {/* 当前步骤的操作按钮 */}
                      {currentStep === index && step.action && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleNavigate();
                          }}
                          className="mt-3 px-3 py-1.5 bg-white text-neutral-900 text-xs font-medium rounded-lg hover:bg-neutral-200 transition-colors"
                        >
                          {step.action}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* 底部操作 */}
            <div className="flex items-center justify-between mt-6 pt-4 border-t border-neutral-800">
              <button
                onClick={handleDismiss}
                className="text-neutral-500 hover:text-white text-xs transition-colors"
              >
                不再显示
              </button>
              <div className="flex gap-2">
                {currentStep > 0 && (
                  <button
                    onClick={() => setCurrentStep((s) => s - 1)}
                    className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-white text-xs rounded-lg transition-colors"
                  >
                    上一步
                  </button>
                )}
                {currentStep < steps.length - 1 ? (
                  <button
                    onClick={() => setCurrentStep((s) => s + 1)}
                    className="px-3 py-1.5 bg-white hover:bg-neutral-200 text-neutral-900 text-xs font-medium rounded-lg transition-colors"
                  >
                    下一步
                  </button>
                ) : (
                  <button
                    onClick={handleDismiss}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium rounded-lg transition-colors"
                  >
                    完成
                  </button>
                )}
              </div>
            </div>
          </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}