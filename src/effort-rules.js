// Runs in the renderer. Never keep a copy of the draft between calls.
function ringsideEffortPrompt(text) {
  // Instructions often surround pasted code. Keep both ends, marking any
  // truncated clause so it cannot become an explicit instruction.
  let prose = text.replace(/```[\s\S]*?(?:```|$)/g, ' ');
  // A title to translate can describe a much harder task than the edit itself.
  if (/翻译|润色|校对|\b(?:translate|proofread|rephrase)\b/i.test(prose)) {
    prose = prose.replace(/“[^“”\n]*”|「[^「」\n]*」|‘[^‘’\n]*’|"[^"\n]*"/g, ' ');
  }
  return (prose.length > 4096 ? prose.slice(0, 2048) + '…\n…' + prose.slice(-2048) : prose).toLowerCase();
}

function explicitRingsideEffort(text) {
  if (typeof text !== 'string' || !/(?:思考|推理)强度|reasoning effort/i.test(text)) return null;
  // Match a directive, not a question about the setting or a negated request.
  for (const part of ringsideEffortPrompt(text).split(/[\n,，。.!！;；]/)) {
    const clause = part.trim().replace(/^(?:请\s*|please\s+)/, '');
    if (/[?？]|怎么|如何|怎样|是否|为什么/.test(clause)) continue;
    const level = /^(?:使?用|use )\s*(extra high|\S{1,10}?)\s*(?:思考强度|推理强度|reasoning effort)/.exec(clause)?.[1]
      ?? /^(?:把|将|set )?(?:思考强度|推理强度|reasoning effort)(?:\s*(?:[:：=]|设置?为|为|用|to))?\s*(extra high|\S{1,10})$/.exec(clause)?.[1];
    if (!level) continue;
    if (level === 'max' || level === 'ultra') return level;
    if (/^(?:低|轻度|light|low)$/.test(level)) return 'low';
    if (/^(?:中等?|medium)$/.test(level)) return 'medium';
    if (/^(?:高|high)$/.test(level)) return 'high';
    if (/^(?:[超极最]高|extra[ -]?high|xhigh)$/.test(level)) return 'xhigh';
  }
  return null;
}

// Only complete, unambiguous messages can skip the model call. A greeting
// followed by instructions must still be classified on the work requested.
function isRingsideSimpleMessage(text) {
  if (!text || text.length > 96) return false;
  const message = text.normalize('NFKC').trim().toLowerCase()
    .replace(/[\s,.!?~。、👋\p{Emoji_Modifier}]+$/u, '');
  return /^(?:hi|hello|hey)(?:[, ]+(?:there|world|codex))?$/.test(message)
    || /^(?:good (?:morning|afternoon|evening)|thanks|thank you|ping|how are you)$/.test(message)
    || /^(?:你好|您好|大家好|嗨|哈喽|哈啰|早上好|早安|中午好|下午好|晚上好|晚安|在吗|在不在|谢谢|多谢)(?:呀|啊|吗)?$/.test(message)
    || /^(?:what is\s+|(?:请问|计算|算一下)\s*)?\d{1,9}\s*[-+*/×÷]\s*\d{1,9}\s*(?:=|等于几|等于多少|是多少)?$/.test(message);
}

// Apply the same opt-out to local and model recommendations. Ultra Fast
// controls speed and does not request or forbid delegation.
function ringsideAvoidUltra(prompt) {
  const text = prompt.replace(/\s+/g, ' ');
  return /串行|按顺序|(?:独自|你单独|你自己)(?:处理|完成|执行|解决|做)|不并行|不委派|不拆分|并行不可用/.test(text)
    || /(?:^别|[，。；,;！!？? 但请也]别|不[要必应能可许用需宜]|不允许|不适合|不使用|不启用|无需|无法|禁止|禁用|避免)[^，。；,.!?！？;]{0,20}(?:并行|子代理|委派|拆分|同时执行|ultra(?![ -]*fast))/.test(text)
    || /\b(?:sequential(?:ly)?|serially|one at a time|by yourself|single[ -]agent|inseparable)\b/.test(text)
    || /\b(?:not|never|avoid|without|cannot|\w+n['’]t|no)\b[^,.!?;]{0,48}(?:parallel|sub[ -]?agents?|delegat|split|independent|ultra\b(?![ -]*fast))/.test(text);
}

// Require evidence about the structure of the work before choosing Max or Ultra.
function ringsideDeepEffort(prompt, signals) {
  if (/(?:如何|怎样|怎么).{0,12}(?:设置|配置|启用)|\bhow (?:to|do i) (?:set|configure|enable)\b/.test(prompt)) return;
  const difficult = /极难|高难度|极其复杂|复杂任务|\b(?:challenging|complex tasks|extremely difficult)\b/.test(prompt);
  // “并行任务崩溃” describes a problem, not a request to split the work.
  const parallel = /并行地?\s*(?:完成|处理|执行|推进|排查|解决|分析|调查|调研|研究|开发|实现|重构|验证|审计|修复|测试|检查|设计)/.test(prompt)
    || /(?:让|启动|用|交给|委派|分派).{0,8}子代理|\b(?:in parallel|parallelize|(?:use|ask|spawn|delegate to) (?:multiple |\d+ )?sub[ -]?agents?)\b/.test(prompt);
  if (parallel && (signals >= 2 || difficult && signals > 0)) {
    const independent = /互不依赖|彼此独立|相互独立|(?:多个|[两二三四五六七八九十\d][个项组]).{0,12}独立/.test(prompt)
      || /\bindependent(?:ly)?\b/.test(prompt);
    if (independent && !ringsideAvoidUltra(prompt)) return 'ultra';
  }

  const single = /同一|单一|唯一|(?:只|专注).{0,8}一个|(?:强|高度|紧密)耦合|无法拆分|\b(?:single|tightly coupled|inseparable)\b/.test(prompt);
  if (!single || !(signals || difficult)) return;
  const proof = /(?:严格|严谨|形式化)(?:推导|证明|验证)/.test(prompt)
    || /\b(?:rigorous|formal)(?:ly)? (?:proof|prove|derive|derivation|verify|verification)\b/.test(prompt);
  const exhaustive = /穷举(?:验证|检查|测试)|长时间(?:验证|测试)|所有(?:可能的)?交错顺序/.test(prompt)
    || /\b(?:exhaustive(?:ly)? (?:verification|testing|check|verify|test)|all (?:possible )?interleavings)\b/.test(prompt);
  const skipped = /(?:不必|无需|不要|不用|不需要).{0,8}(?:证明|推导|验证|穷举)/.test(prompt)
    || /\b(?:not|without|avoid)\b.{0,20}(?:proof|prove|exhaustive)/.test(prompt);
  if ((proof || exhaustive) && !skipped) return 'max';
}

// Only whole layer names qualify. "UI 的登录按钮" is a component, and
// "UI 和布局" is one kind of work. Visual design and flow design can be
// worked on separately when BOTH are requested across the whole product.
function ringsideLayerEffort(target) {
  if (!target) return 'xhigh';
  const layout = /^(?:ui|ui界面|(?:用户)?界面|视觉|页面|导航|布局|设计系统|组件库|user interface|visual design|layouts?|navigation|design system|screens?|pages?)(?:设计|规范|风格|布局|体系|结构)?$/;
  const behavior = /^(?:ux|交互|用户体验|操作流程|使用流程|user experience|interactions?|user flows?)(?:设计|体验|逻辑|流程|规范|方式)?$/;
  const structure = /^(?:架构|代码结构|代码|源代码|前端|后端|接口|数据访问层|数据模型|权限体系|认证体系|路由系统|状态管理|architecture|front[ -]?end|back[ -]?end)$/;
  let visuals = false, interactions = false;
  for (const item of target.replace(/ui交互/g, 'ui/交互').split(/以及|和|与|及|、| and |[&+/]/)) {
    const layer = item.trim();
    if (layout.test(layer)) visuals = true;
    else if (behavior.test(layer)) interactions = true;
    else if (!structure.test(layer)) return null;
  }
  return visuals && interactions ? 'ultra' : 'xhigh';
}

function ringsideChineseTarget(target, comprehensive) {
  const root = /^(整个|整套|全|全部|所有)?(?:这个|本|该)?(?:代码库|项目|工程|仓库|网站|系统|应用|产品|平台|app|站)/.exec(target);
  let rest = root ? target.slice(root[0].length).replace(/^的/, '') : target;
  // A single page or module is local even if it is redesigned in full.
  const group = /^(?:所有|全部|每个|各个|全)(模块|页面|界面|服务|客户端)/.exec(rest);
  if (group) {
    const tail = rest.slice(group[0].length);
    rest = /^[和与及、&+/]/.test(tail) ? group[1] + tail : tail.replace(/^的/, '');
  }
  const scale = /^(?:整体|全局|全部|所有|整套|整个|全套)的?/.exec(rest);
  if (!group && !root?.[1] && !scale && !(root && comprehensive)) return null;
  if (scale && !root && /^(?:页面|模块|服务)/.test(rest.slice(scale[0].length))) return null;
  if (scale) rest = rest.slice(scale[0].length);
  return ringsideLayerEffort(rest);
}

function ringsideEnglishTarget(target) {
  const scope = /^(?:(?:the|this|our|my) )?(?:(?:whole|entire|full) (?:project|code ?base|repo(?:sitory)?|application|app|website|system)|(?:all|every) (screens?|pages?|modules?|services?)|(?:project|codebase|repo(?:sitory)?|app|site|system)[ -]wide)\b/;
  const phrase = target.replace(/^(?:the|our|my) /, '');
  const [object, coverage] = phrase.split(/ (?:across|throughout|of|for|in) /, 2);
  if (coverage && scope.exec(coverage)?.[0] === coverage) return ringsideLayerEffort(object);
  const start = scope.exec(object);
  if (!start) return null;
  let rest = object.slice(start[0].length).replace(/^(?:['’]s)? /, '');
  if (start[1] && rest.startsWith('and ')) rest = start[1] + ' ' + rest;
  return ringsideLayerEffort(rest);
}

// Keep the change, coverage and object in one clause. A limit on the
// deliverable overrides broad context elsewhere in the request.
function ringsideProjectEffort(prompt) {
  const action = /重构|重写|重新设计|重新规划|重做|重新做|改版|重塑|改造/;
  const english = /\b(?:refactor(?:ing)?|rewrite|redesign|rework|overhaul|revamp)\b/;
  if (!action.test(prompt) && !english.test(prompt)) return null;
  if (/(?:^|[，,。；;\n])\s*(?:但|实际|目前|这次|现在|本次|先|暂时)*(?:仅|只)(?:限|动|需要?|要|改|做|换|修改|调整|替换|处理)/.test(prompt)
      || /\b(?:only|just) (?:change|update|edit|replace|touch)\b/.test(prompt)) return null;
  let result = null;
  const clauses = prompt.split(/[\n，。；！？,;.!?]/);
  for (const [index, clause] of clauses.entries()) {
    const text = clause.replace(/\s/g, '');
    const verb = action.exec(text);
    if (verb) {
      const before = text.slice(0, verb.index);
      if (/不要|不用|无需|不必|不需要|暂不|请勿|^别|[请先也但]别|避免|禁止|不打算|不想|不$|是否|估算|评估|翻译|如何|怎么|解释/.test(before)) continue;
      const after = text.slice(verb.index + verb[0].length)
        .split(/并且?|同时|要求|保留|保持|包括|确保|[:：]/, 1)[0].replace(/^一下|(?:一遍|一下|吧)$/g, '');
      const complete = /(?:整体|全面|彻底)$/.test(before);
      const subject = before.replace(/^.*(?:把|将|对|给|为)/, '').replace(/^(?:请)?(?:帮我)?/, '')
        .replace(/都?(?:需要|要)?(?:进行|做|来)?(?:一次)?(?:整体|全面|彻底|统一)?$/, '');
      // In “给整个项目重新设计导航”, the verb separates scope from object.
      const split = after && /[给为对]/.test(before);
      const topic = clauses[index - 1]?.replace(/\s/g, '') ?? '';
      result = ringsideChineseTarget(after || subject || topic, complete)
        ?? (split ? ringsideChineseTarget(subject + '的' + after, complete) : null) ?? result;
    } else {
      const line = clause.trim().replace(/\s+/g, ' ');
      const change = english.exec(line);
      if (!change) continue;
      const before = line.slice(0, change.index).trim();
      if (/\b(?:no|not|never|avoid|without|don['’]t|how long|estimate|translate)\b/.test(before)) continue;
      const after = line.slice(change.index + change[0].length).trim()
        .split(/:| (?:with|to|while|from|without|including|and (?:keep|preserve|run|test))\b/, 1)[0];
      result = ringsideEnglishTarget(after || before.replace(/^(?:do |perform )?a /, '')) ?? result;
    }
    if (result === 'ultra') {
      // A preserved layer cannot supply a second independent workstream.
      const preserve = /(?:不(?:要)?(?:改|动)|保留|保持)(?:原有|原来|现有|当前)?(?:的)?(?:交互|流程|布局|视觉|ui)|(?:交互|流程|布局|视觉|ui)(?:保持)?不(?:改|动|变)/;
      if (preserve.test(prompt) || /\b(?:preserve|keep) (?:the )?(?:existing |current )?(?:interactions?|ui|layout)\b/.test(prompt)) return 'xhigh';
      return result;
    }
  }
  return result;
}

function recommendRingsideEffort(text, defaultEffort = 'medium', explicit = explicitRingsideEffort(text), judged = null) {
  if (typeof text !== 'string' || !text.trim()) return null;
  if (explicit) return explicit;
  if (isRingsideSimpleMessage(text)) return 'low';

  // Count each signal once. Repeated dictation, size and a numbered list
  // alone don't indicate a need for deeper reasoning.
  const prompt = ringsideEffortPrompt(text);
  const projectRefactor = ringsideProjectEffort(prompt);
  const avoidUltra = (projectRefactor === 'ultra' || judged === 'ultra') && ringsideAvoidUltra(prompt);
  if (projectRefactor === 'ultra' && !avoidUltra) return 'ultra';
  if (judged && !(judged === 'ultra' && avoidUltra)) {
    return projectRefactor && ['low', 'medium', 'high'].includes(judged) ? 'xhigh' : judged;
  }
  const risk = /生产环境|线上事故|数据丢失|数据一致性|安全漏洞/.test(prompt)
    || /\b(?:production|data loss|data integrity|security breach)\b/.test(prompt);
  const design = /架构|重构|系统设计|跨模块|跨服务|迁移|分布式|并发|性能优化|优化性能|性能瓶颈/.test(prompt)
    || /\b(?:architecture|refactor\w*|redesign\w*|migrat\w*|distributed|concurren\w*|performance)\b/.test(prompt);
  const debug = /排查|诊断|定位问题|调试|根因|报错|崩溃|死锁|内存泄漏|(?:解决|修复).{0,40}(?:问题|故障|异常|失败)/.test(prompt)
    || /\b(?:debug\w*|troubleshoot\w*|root cause|bugs?|crash\w*|deadlocks?|memory leaks?|failing tests?)\b/.test(prompt);
  const deep = /(?:深入|深度)(?:研究|分析|调研)|安全审计|权衡|多方案对比/.test(prompt)
    || /\b(?:deep research|in-depth analysis|security audit|trade[ -]?offs?|competing requirements)\b/.test(prompt);
  const steps = /多阶段|先.{1,120}再|然后|最后(?:验证|测试)|并(?:补充|添加|编写|运行|跑).{0,12}测试/.test(prompt)
    || /\bthen\b|\band (?:add|write|run) .{0,20}tests?\b/.test(prompt)
    || /^[ \t]*1[.、)].+\n[ \t]*2[.、)]/m.test(prompt);
  const signals = [risk, design, debug, deep].filter(Boolean).length;
  const intensive = ringsideDeepEffort(prompt, signals);
  if (intensive) return intensive;
  if (projectRefactor) return 'xhigh';
  // A live migration implies coordinated rollout and verification even when
  // those steps aren't listed. Otherwise require multiple demanding signals.
  if (risk && /(?:零停机|不停机|无损).{0,12}迁移|\bzero[ -]downtime\b.{0,32}\bmigrat/.test(prompt)) return 'xhigh';
  if (steps && signals >= 2) return 'xhigh';
  if (design || debug || deep) return 'high';
  if (steps || /规划|计划|实现|开发|功能|调研|研究|验证|\b(?:plan|implement|build|feature|research|verify)\b/.test(prompt)) return 'medium';
  if (/错别字|拼写|标点|改名|重命名|翻译|润色|格式化|改.{0,12}(?:文案|标题|文字|颜色|字号|邮件)|(?:改|替换)[成为]|补充注释/.test(prompt)
      || /\b(?:typos?|spelling|punctuation|rename|translate|proofread|reformat|rewrite .{0,20}(?:email|title|copy))\b/.test(prompt)) return 'low';
  if (risk) return 'high';
  if (/新增|创建|添加|增加|编写|整理|分析|测试|\b(?:create|add|write|organize|analy[sz]e|tests?)\b/.test(prompt)) return 'medium';
  return ['low', 'medium', 'high', 'xhigh'].includes(defaultEffort) ? defaultEffort : 'medium';
}
