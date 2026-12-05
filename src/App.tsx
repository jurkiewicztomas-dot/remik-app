const dataBuilda = new Date(__BUILD_DATE__).toLocaleString('pl-PL', {
  dateStyle: 'short',
  timeStyle: 'short',
})

function App() {
  return (
    <main className="ekran">
      <h1>Remik</h1>
      <p className="wkrotce">Wkrótce</p>
      <footer className="wersja">
        wersja {__APP_VERSION__} · {__APP_COMMIT__} · {dataBuilda}
      </footer>
    </main>
  )
}

export default App
