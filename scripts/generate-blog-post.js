const fs = require('fs').promises;
const path = require('path');
const matter = require('gray-matter');

// AI가 글을 쓰다 중간에 끊기거나 메타데이터(---)가 깨진 경우 저장을 막아 빈 글 노출을 방지합니다.
function validatePostContent(rawText, label) {
  const text = String(rawText || '').trim();
  if (!text.startsWith('---')) {
    throw new Error(`[검증 실패] ${label}: 상단 메타데이터(---)가 누락되었습니다.`);
  }
  const secondFence = text.indexOf('\n---', 3);
  if (secondFence === -1) {
    throw new Error(`[검증 실패] ${label}: 메타데이터 닫는 구분선(---)이 누락되었습니다.`);
  }
  const { data, content } = matter(text);
  const title = String(data?.title || '').trim();
  const body = String(content || '').trim();
  if (!title) {
    throw new Error(`[검증 실패] ${label}: 제목(title)이 비어 있습니다.`);
  }
  if (!data?.date) {
    throw new Error(`[검증 실패] ${label}: 날짜(date)가 비어 있습니다.`);
  }
  if (body.length < 200) {
    throw new Error(`[검증 실패] ${label}: 본문이 너무 짧습니다 (${body.length}자). 저장을 건너뜁니다.`);
  }
}

// AI가 만든 글에서 닫히지 않은 ** 가 남는지 검사한다.
// (예: `**〈고고다이노 곤충탐험대〉**가` — CommonMark 는 문장부호 뒤·한글 앞의 닫는 ** 를 강조로 보지 않는다.)
// 화면은 remark-fix-loose-strong 플러그인이 보정하지만, 원본 마크다운도 깨끗하게 남도록 경고를 찍는다.
const LOOSE_STRONG = /\*\*(?![ \t])([^\n]*?[^ \t])\*\*[^\s\p{P}\p{S}]/gu;

function warnLooseEmphasis(content, label) {
  const hits = String(content || '').match(LOOSE_STRONG) || [];
  if (hits.length > 0) {
    console.warn(`[경고] ${label}: 닫는 ** 뒤에 한글이 바로 붙은 강조 ${hits.length}곳 — 화면에서는 플러그인이 보정합니다.`);
    hits.slice(0, 3).forEach((h) => console.warn(`        ${h.slice(0, 60)}`));
  }
}

const EMPHASIS_RULE =
  '※ 굵게 표시는 **내용** 처럼 별표 두 개로 감싸고, 닫는 ** 바로 뒤에 한글 조사를 붙이지 마. (예: "**〈공연명〉**가" 대신 "**〈공연명〉** 공연이" 처럼 띄어 쓰거나, 조사가 붙는 자리에는 굵게 쓰지 않기)';

// 종료일이 오늘(한국)보다 이전인 항목은 이미 지난 소식이므로 블로그 소재로 쓰지 않는다.
function kstToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date());
}

function isExpired(endDate, today) {
  const raw = String(endDate || '').trim();
  if (!raw || raw === '상시') return false;
  let iso = '';
  if (/^\d{8}$/.test(raw)) iso = `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`;
  else if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) iso = raw;
  if (!iso) return false;
  return iso < today;
}

async function generateBlogPost() {
  const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
  const DATA_FILE_PATH = path.join(__dirname, '../public/data/chamnongkkun-info.json');
  const POSTS_DIR = path.join(__dirname, '../src/content/posts/');

  if (!GEMINI_API_KEY) {
    console.error('GEMINI_API_KEY 환경 변수가 설정되지 않았습니다.');
    return;
  }

  try {
    // 1단계: 최신 데이터 확인
    const fileContent = await fs.readFile(DATA_FILE_PATH, 'utf-8');
    const db = JSON.parse(fileContent);
    
    // events와 benefits 합쳐서 가장 마지막(최신) 데이터 가져오기
    const today = kstToday();
    const allItems = [...db.events, ...db.benefits].filter((it) => !isExpired(it.endDate, today));
    if (allItems.length === 0) {
      console.log('지금 시점에 유효한 행사/소식이 없어 글을 작성하지 않습니다.');
      return;
    }
    
    // ID 기준으로 가장 큰 데이터가 최신으로 간주
    const latestItem = allItems.sort((a, b) => b.id - a.id)[0];
    const itemName = latestItem.name;
    console.log(`이번 글 소재: ${itemName} (${latestItem.startDate || '?'}~${latestItem.endDate || '?'})`);

    // 2단계: 기존 포스트들과 비교하여 중복 주제 찾기 (최근 30개)
    const existingFiles = await fs.readdir(POSTS_DIR);
    const mdFiles = existingFiles.filter(file => file.endsWith('.md')).sort();
    const recentFiles = mdFiles.slice(-30);
    
    let postListText = "";
    for (const file of recentFiles) {
      const content = await fs.readFile(path.join(POSTS_DIR, file), 'utf-8');
      const titleMatch = content.match(/title:\s*['"]?([^'"\n]+)/);
      if (titleMatch) {
         postListText += `- ${file}: ${titleMatch[1]}\n`;
      }
    }

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`;
    
    // AI에게 중복 여부 확인
    const checkPrompt = `내가 새로 작성할 블로그 글의 정보는 다음과 같아.
제목(이름): ${itemName}
요약: ${latestItem.summary}

아래는 기존에 작성된 최신 블로그 글 목록(파일명: 제목)이야.
${postListText}

새로 작성할 내용이 위 목록 중에 완전히 같은 행사나 사실상 80% 이상 겹치는 동일한 주제라면, 해당 파일명(예: 2026-04-05-keyword.md)을 딱 1개만 정확히 출력해줘.
만약 중복되는 게 조금도 없거나 새로운 행사/정보라면 대문자로 'NEW'라고만 출력해. 다른 설명은 절대 추가하지 마.`;

    const checkResponse = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: checkPrompt }] }]
      })
    });

    if (!checkResponse.ok) {
      throw new Error(`Gemini API 호출 실패 (중복 확인): ${checkResponse.status}`);
    }

    const checkJson = await checkResponse.json();
    let checkResult = checkJson.candidates[0].content.parts[0].text.trim();
    // 마크다운 백틱 등이 들어올 수 있으므로 정리
    checkResult = checkResult.replace(/[`"]/g, '').trim();
    console.log(`중복 체크 결과: ${checkResult}`);

    // 3단계: 업데이트 처리 또는 새 글 작성
    if (checkResult !== 'NEW' && checkResult.endsWith('.md')) {
      const targetFilePath = path.join(POSTS_DIR, checkResult);
      let originalPost = "";
      try {
        originalPost = await fs.readFile(targetFilePath, 'utf-8');
      } catch (err) {
        console.error('반환된 파일이 없습니다, 새 글 작성을 진행합니다.');
      }
      
      if (originalPost) {
        console.log(`${checkResult} 파일 업데이트 진행 중...`);
        const updatePrompt = `아래는 기존에 작성된 블로그 마크다운 글이야.
[기존 글 시작]
${originalPost}
[기존 글 끝]

그리고 방금 새로 들어온 최신 정보는 다음과 같아.
추가 내용: ${JSON.stringify(latestItem, null, 2)}

위의 추가 내용을 반영해서 기존 글을 더 풍부하고 최신화된 글로 업데이트해줘.
주의사항:
1. 문서 가장 처음 부분에 있는 '---' 로 둘러싸인 메타데이터(포맷) 구역은 반드시 유지해.
2. 단, 'date:' 부분을 오늘 날짜인 ${today}로 변경해줘. 이를 통해 목록의 최상단에 올라가게 해야 해.
3. 원래 글에서 이제는 필요 없어진 낡은 부분은 교체하고, 새로운 정보가 자연스럽게 녹아들게 본문을 정리해.
4. 블로그 포스팅 형태(친근한 말투)를 계속 띄어야 해.
5. 마크다운 본문과 메타데이터만 완벽하게 출력하고, 다른 안내말이나 이상한 기호는 절대 출력하지 마.
${EMPHASIS_RULE}`;

        const updateResponse = await fetch(geminiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: updatePrompt }] }]
          })
        });

        if (!updateResponse.ok) {
          throw new Error(`Gemini API 호출 실패 (글 업데이트): ${updateResponse.status}`);
        }

        const updateJson = await updateResponse.json();
        const updatedContent = updateJson.candidates[0].content.parts[0].text;
        
        let finalContent = updatedContent.trim();
        // 앞뒤에 ```markdown 태그가 붙어있는 경우 제거
        if (finalContent.startsWith('```markdown')) {
          finalContent = finalContent.replace(/^```markdown\n/, '').replace(/\n```$/, '');
        } else if (finalContent.startsWith('```')) {
          finalContent = finalContent.replace(/^```\n/, '').replace(/\n```$/, '');
        }

        validatePostContent(finalContent, checkResult);
        warnLooseEmphasis(finalContent, checkResult);

        // 새 파일명 생성: 기존 파일의 날짜 부분을 오늘 날짜로 변경
        let newFilename = checkResult;
        const dateRegex = /^\d{4}-\d{2}-\d{2}-/;
        if (dateRegex.test(checkResult)) {
          newFilename = checkResult.replace(dateRegex, `${today}-`);
        } else {
          newFilename = `${today}-${checkResult}`;
        }
        
        const newFilePath = path.join(POSTS_DIR, newFilename);
        
        await fs.writeFile(newFilePath, finalContent, 'utf-8');
        
        // 기존 파일과 새 파일 이름이 다를 경우 기존 파일 삭제하여 중복 방지
        if (newFilePath !== targetFilePath) {
          try {
            await fs.unlink(targetFilePath);
            console.log(`기존 파일 삭제 완료: ${checkResult}`);
          } catch (e) {
            console.error(`기존 파일 삭제 중 오류:`, e);
          }
        }
        
        console.log(`업데이트 완료: ${newFilename} (새로운 글 제목 및 날짜로 갱신되었습니다)`);
        return;
      }
    }

    // NEW 이거나 파일을 못 찾은 경우 새 글 작성
    console.log('새 글 작성을 진행합니다.');
    
    const prompt = `아래 공공기관/새소식 정보를 바탕으로 블로그 글을 작성해줘.
${latestItem.detailContent ? `이미 작성된 상세 내용이 있다면 이것을 참고하여 잘 다듬어줘: ${latestItem.detailContent}` : ''}

정보: ${JSON.stringify(latestItem, null, 2)}

아래 형식으로 출력해줘. 반드시 이 형식만 출력하고 다른 텍스트는 빼!
---
title: (친근하고 흥미로운 제목)
date: ${today}
summary: (핵심 요약)
category: 정보
tags: [태그1, 태그2, 태그3]
source_link: ${latestItem.link}
---

(본문: 800자 이상, 친근한 블로그 말투, 추천 이유 3가지 포함, 행사의 경우 신청 방법 안내)

${EMPHASIS_RULE}

마지막 줄에 FILENAME: ${today}-keyword 형식으로 파일명을 꼭 출력해줘. 키워드는 영문 소문자와 하이픈(-) 조합으로 써.`;

    const geminiResponse = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }]
      })
    });

    if (!geminiResponse.ok) {
      throw new Error(`Gemini API 호출 실패: ${geminiResponse.status}`);
    }

    const geminiJson = await geminiResponse.json();
    let resultText = geminiJson.candidates[0].content.parts[0].text;
    
    if (resultText.startsWith('\`\`\`markdown')) {
      resultText = resultText.replace(/^\`\`\`markdown\n/, '').replace(/\n\`\`\`$/, '');
    } else if (resultText.startsWith('\`\`\`')) {
      resultText = resultText.replace(/^\`\`\`\n/, '').replace(/\n\`\`\`$/, '');
    }

    // 파일 저장 분리
    const lines = resultText.trim().split('\n');
    let filenameLineIndex = -1;
    for (let i = lines.length - 1; i >= 0; i--) {
      if (lines[i].includes('FILENAME:')) {
        filenameLineIndex = i;
        break;
      }
    }

    if (filenameLineIndex === -1) {
      throw new Error('파일명을 찾을 수 없습니다. (FILENAME: 형식 누락)');
    }

    let filename = lines[filenameLineIndex].replace('FILENAME:', '').replace(/['"\`]/g, '').trim();
    if (!filename.endsWith('.md')) {
      filename += '.md';
    }
    
    const postContent = lines.slice(0, filenameLineIndex).join('\n').trim();
    validatePostContent(postContent, filename);
    warnLooseEmphasis(postContent, filename);

    await fs.writeFile(path.join(POSTS_DIR, filename), postContent, 'utf-8');
    console.log(`생성 완료: ${filename}`);

  } catch (error) {
    console.error('스크립트 실행 중 오류 발생:', error);
  }
}

generateBlogPost();
