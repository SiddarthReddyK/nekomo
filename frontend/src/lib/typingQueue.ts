export function createTypingQueue(
  onText: (text: string) => void
) {
  const queue: string[] = []

  let typing: Promise<void> | null = null

  async function processQueue() {
    while (queue.length > 0) {
      let characters = 2

      if (queue.length > 600) {
        characters = 8
      } else if (queue.length > 250) {
        characters = 5
      } else if (queue.length > 80) {
        characters = 3
      }

      const text = queue.splice(0, characters).join('')

      onText(text)

      await new Promise<void>(resolve => {
        setTimeout(resolve, 24)
      })
    }

    typing = null
  }

  function add(text: string) {
    queue.push(...Array.from(text))

    if (!typing) {
      typing = processQueue()
    }
  }

  async function finish() {
    while (typing) {
      await typing
    }
  }

  return { add, finish }
}