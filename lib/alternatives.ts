// Editorial shortlists stay separate from the changing Steam tag matches.
type Pick = { appid: string; name: string; focus: string; comparison: string }
type Guide = { title: string; summary: string; question: string; advice: string; picks: Pick[] }
export function alternatives(id: string, en: boolean): Guide | undefined {
  switch (id) {
    case '252490':
      return {
        title: en
          ? 'Alternatives to Rust on Steam for builders and survival fans'
          : '러스트 같은 생존 게임 추천 · 건축, 약탈, 협동 비교',
        summary: en
          ? 'Try Valheim for a shared base, DayZ for tense encounters or V Rising for castle building and boss hunts. Choose by what you want to protect when you log off.'
          : '러스트에서 집 짓기가 제일 좋았다면 발하임, 낯선 생존자를 만나는 긴장감이 좋았다면 데이즈, 성을 키우며 보스를 잡고 싶다면 브이라이징을 먼저 살펴보세요.',
        question: en
          ? 'Would you still play if nobody raided your base?'
          : '다른 팀이 쳐들어오지 않아도 재미있을까요?',
        advice: en
          ? 'Ask the person who plays least often. If they want to come back to the house they built, start a private world. If their best story is about escaping with one bag of supplies, look for a server where other players can interfere. Check the server rules on raids and resets before settling in.'
          : '접속 시간이 가장 짧은 친구에게 먼저 물어보세요. 주말마다 지은 집이 그대로 남아 있어야 좋다면 비공개 월드가 편해요. 짐 한 가방만 들고 낯선 팀을 피해 돌아온 순간이 더 기억난다면 다른 플레이어와 마주치는 서버가 잘 맞아요. 터를 잡기 전에 습격 허용 시간과 초기화 규칙을 확인하세요.',
        picks: [
          {
            appid: '892970',
            name: 'Valheim',
            focus: en ? 'Keep the base, skip rival clans' : '우리끼리 짓고 탐험하기',
            comparison: en
              ? 'Host a private world and split the first evening between gathering wood and building a roof. The next trip into dangerous terrain gives your base a purpose even without rival players.'
              : '친구들끼리 월드를 열고 목재를 구하는 조와 지붕을 올리는 조를 나눠 보세요. 다른 팀과 싸우지 않아도 위험한 지역으로 원정을 떠날 때마다 돌아올 거점이 필요해요.',
          },
          {
            appid: '221100',
            name: 'DayZ',
            focus: en ? 'Keep the tension of meeting strangers' : '낯선 생존자와의 긴장감',
            comparison: en
              ? 'A stranger between you and the next town can change the whole route. Pick DayZ if deciding who to trust matters more to your group than designing a fortified compound.'
              : '다음 마을로 가는 길에 낯선 사람 한 명만 나타나도 이동 계획이 바뀌어요. 요새의 방어선을 설계하는 시간보다 상대를 믿어도 될지 판단하는 순간에 더 몰입한다면 추천해요.',
          },
          {
            appid: '1604030',
            name: 'V Rising',
            focus: en ? 'Build between boss hunts' : '성 건설과 보스 사냥',
            comparison: en
              ? 'Choose a PvE server for a quieter castle project or check the PvP rules with your group. Each hunt gives a returning player a concrete goal for the evening.'
              : '성을 꾸미는 게 목적이라면 PvE 서버를, 경쟁도 원한다면 PvP 규칙을 살펴보세요. 다음에 잡을 보스를 정해 두면 오랜만에 접속한 친구도 바로 합류할 목표가 생겨요.',
          },
        ],
      }
    case '105600':
      return {
        title: en
          ? 'Games like Terraria on Steam for mining, building and co-op'
          : '테라리아 비슷한 게임 추천 · 채굴과 건축, 보스전 비교',
        summary: en
          ? 'Keep digging in Core Keeper, explore new planets in Starbound or build a 3D settlement in Valheim. Compare three co-op paths after Terraria.'
          : '테라리아처럼 땅을 파고 싶다면 코어 키퍼, 2D 화면에서 새 행성을 탐험하고 싶다면 스타바운드, 입체적인 집을 함께 짓고 싶다면 발하임을 추천해요.',
        question: en
          ? 'What did you do between Terraria bosses?'
          : '테라리아에서 보스를 잡고 난 뒤 뭘 했나요?',
        advice: en
          ? 'Think about the first thing you did after a boss fight. If the team split up to mine, choose a shared cavern. If everyone spent an hour remodeling a house, look for a world you can keep building in. Leave a marked chest at spawn so the last person to join can catch up.'
          : '한 명은 지하로 내려가고 한 명은 창고를 정리했다면 같은 공간에서 역할을 나누는 게임이 잘 맞아요. 모두가 새 지형을 보러 떠났다면 탐험 범위가 넓은 게임을 골라 보세요. 뒤늦게 합류하는 친구를 위해 시작 지점에 장비 상자를 두는 것도 좋아요.',
        picks: [
          {
            appid: '1621690',
            name: 'Core Keeper',
            focus: en ? 'Dig a tunnel back to home' : '지하를 파고 길 연결하기',
            comparison: en
              ? 'The view shifts overhead, so branching tunnels feel like drawing a map together. Let one player extend the route and another build a farm near the core.'
              : '위에서 내려다보는 시점이라 터널이 갈라질 때마다 함께 지도를 그리는 느낌이 들어요. 한 명이 길을 내는 사이 다른 한 명은 코어 주변에 농장을 만들어 보세요.',
          },
          {
            appid: '211820',
            name: 'Starbound',
            focus: en ? 'Keep the side view, change planets' : '2D 조작으로 낯선 행성 탐험하기',
            comparison: en
              ? 'A familiar side view makes the jump easy. Once the ship is ready, try a different planet whenever your group wants a fresh landscape.'
              : '옆에서 보는 2D 조작이 익숙한 모임에 잘 맞아요. 우주선을 준비한 뒤에는 새로운 풍경을 보고 싶을 때마다 다음 행성을 골라 떠날 수 있어요.',
          },
          {
            appid: '892970',
            name: 'Valheim',
            focus: en ? 'Turn building into a group project' : '입체적인 마을 짓기',
            comparison: en
              ? 'A roof and its supports become part of the puzzle in 3D. Try one small waterfront shelter before committing to a village or heading out to fight a boss.'
              : '3D 공간에서 지붕을 어떻게 받칠지까지 함께 고르는 재미가 있어요. 큰 마을을 짓기 전 물가에 작은 집을 완성하고 다음 보스 원정의 출발점으로 삼아 보세요.',
          },
        ],
      }
    case '108600':
      return {
        title: en
          ? 'Games like Project Zomboid for co-op survival on Steam'
          : '프로젝트 좀보이드 같은 게임 추천 · 거점 방어와 협동 생존',
        summary: en
          ? 'Choose 7 Days to Die for horde defense, DayZ for risky supply runs or Don’t Starve Together for managing a camp. Compare what can end a run in each.'
          : '좀보이드처럼 친구와 살아남을 게임을 골라 보세요. 거점 방어는 7 Days to Die, 긴장감 있는 수색은 DayZ, 식량과 계절 관리는 돈스타브 투게더가 잘 맞아요.',
        question: en
          ? 'Which part of a supply run do you miss?'
          : '보급품을 찾으러 나갈 때 어느 순간이 좋았나요?',
        advice: en
          ? 'A group that enjoyed packing and dividing supplies may be happy without zombies. If you loved the sprint home with a horde behind you, try a game with a clear defense deadline. For a first session, agree on a rendezvous and who carries the spare tools.'
          : '떠나기 전에 음식과 도구를 나누는 과정이 가장 좋았다면 좀비가 없는 게임도 후보가 돼요. 반대로 무리를 피해 집으로 뛰어오는 순간이 좋았다면 방어할 시점이 분명한 게임이 어울려요. 첫날에는 다시 만날 지점과 예비 도구를 챙길 사람부터 정하세요.',
        picks: [
          {
            appid: '251570',
            name: '7 Days to Die',
            focus: en ? 'Prepare for the next horde' : '습격에 맞춰 거점 보강하기',
            comparison: en
              ? 'You defend your walls in first person. Send a pair to search buildings while the others reinforce one approach. The next wave gives both jobs the same deadline.'
              : '1인칭으로 직접 방어선을 지켜요. 두 명은 건물을 수색하고 나머지는 한쪽 출입로를 보강해 보세요. 다음 습격이 다가오면 두 조가 언제 모여야 할지 분명해져요.',
          },
          {
            appid: '221100',
            name: 'DayZ',
            focus: en ? 'Make every supply run count' : '보급품을 들고 무사히 돌아오기',
            comparison: en
              ? 'Other survivors compete for the same scarce supplies. Pick a landmark outside town to meet again and plan a retreat before you enter.'
              : '다른 생존자도 같은 물자를 찾고 있어서 작은 마을 하나를 수색할 때도 긴장감이 커요. 진입 전에 마을 밖의 집결지와 퇴로를 함께 정하세요.',
          },
          {
            appid: '322330',
            name: 'Don’t Starve Together',
            focus: en ? 'Survive a season together' : '계절이 바뀌기 전에 자원 비축하기',
            comparison: en
              ? 'Trade the zombie threat for hunger, darkness and weather. If one friend prefers tending the camp while others explore, agree on the supplies everyone should bring home before nightfall.'
              : '좀비 대신 허기와 어둠, 날씨에 대비해요. 한 명은 거점을 돌보고 다른 친구들은 탐험하는 모임이라면 해가 지기 전까지 각자 가져올 물자를 정해 보세요.',
          },
        ],
      }
  }
}
