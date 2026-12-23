import {spawnSync} from 'node:child_process'
import {existsSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {setTimeout as wait} from 'node:timers/promises'

process.chdir(fileURLToPath(new URL('..',import.meta.url)))
// The Windows checkout can belong to the account that created the project.
// Limit trust to this checkout and to Git processes started by this publisher.
const configIndex=Number(process.env.GIT_CONFIG_COUNT||0)
const gitEnv={
  ...process.env,
  GIT_CONFIG_COUNT:String(configIndex+1),
  ['GIT_CONFIG_KEY_'+configIndex]:'safe.directory',
  ['GIT_CONFIG_VALUE_'+configIndex]:process.cwd().replaceAll('\\','/')
}
const gitExe=process.platform==='win32'&&existsSync('C:/Program Files/Git/cmd/git.exe')
  ?'C:/Program Files/Git/cmd/git.exe':'git'
const owner='roshanraj9136'
const name='gridwise-rag'
const repository=owner+'/'+name
const remote='https://github.com/'+repository+'.git'
const gitApi='https://api.github.com'
const pages='https://'+owner+'.github.io/'+name+'/'
const homepage='https://gridwise-rag.vercel.app/'

function git(args,input,optional=false){
  const result=spawnSync(gitExe,args,{encoding:'utf8',env:gitEnv,input,windowsHide:true})
  if(result.error)throw Error('Could not start Git: '+result.error.message)
  if(result.status!==0&&!optional){
    if(args[0]==='credential')throw Error('Git Credential Manager could not sign in to GitHub as '+owner+'.')
    const detail=result.stderr?.trim()||'exit code '+result.status
    throw Error('git '+args[0]+' failed: '+detail)
  }
  return result.stdout?.trim()||''
}

async function checkNetwork(url){
  try{await fetch(url,{method:'HEAD',signal:AbortSignal.timeout(8000)})}
  catch{throw Error('Cannot connect to '+url+' from this session.')}
}

async function verify(urls){
  for(let i=0;i<12;i++){
    for(const url of urls){
      try{
        const reply=await fetch(url,{signal:AbortSignal.timeout(6000)})
        if(!reply.ok||!(await reply.text()).includes('<title>Gridwise'))continue
        const app=await fetch(new URL('./app.js',url),{signal:AbortSignal.timeout(6000)})
        if(app.ok&&(await app.text()).includes('renderChat'))return url
      }catch{}
    }
    if(i<11)await wait(5000)
  }
  throw Error('Could not verify public access to '+urls.join(' or '))
}

async function publishGithub(account){
  await checkNetwork(gitApi)
  const origin=git(['remote','get-url','origin'],undefined,true)
  if(origin&&origin!==remote)throw Error('The configured origin points to another repository.')
  const result=git(['credential','fill'],'protocol=https\nhost=github.com\nusername='+owner+'\n\n')
  const key=result.match(/^password=([^\r\n]+)$/m)?.[1]
  if(!key)throw Error('Sign in to GitHub with Git Credential Manager.')
  async function api(path,params,allowMissing=false,method=params?'POST':'GET'){
    const response=await fetch(gitApi+path,{
      method,redirect:'error',signal:AbortSignal.timeout(20000),
      headers:{Authorization:'Bearer '+key,Accept:'application/vnd.github+json','Content-Type':'application/json','User-Agent':'Gridwise-Publish'},
      body:params?JSON.stringify(params):undefined
    })
    if(allowMissing&&response.status===404)return null
    if(!response.ok)throw Error('GitHub returned '+response.status+' at '+path+'. Check account and repository permissions.')
    return response.json()
  }
  const user=await api('/user')
  if(user.login.toLowerCase()!==owner)throw Error('Sign in to GitHub as '+owner+'.')
  if(user.email?.toLowerCase()!==account){
    const emails=await api('/user/emails').catch(()=>null)
    if(emails&&!emails.some(e=>e.verified&&e.email.toLowerCase()===account))throw Error('GitHub email does not match the local Git account.')
  }
  const path='/repos/'+repository
  let repo=await api(path,undefined,true)
  if(repo&&!origin&&repo.size!==0)throw Error('A repository with this name already exists. No changes pushed.')
  if(!repo)repo=await api('/user/repos',{name,private:false,auto_init:false,description:'Building energy assistant with hybrid retrieval, Qwen and document citations.'})
  if(repo.owner.id!==user.id||repo.private||repo.clone_url.toLowerCase()!==remote)throw Error('Unexpected repository owner, visibility or URL.')
  if(!origin)git(['remote','add','origin',remote])
  if(git(['remote','get-url','--push','origin'])!==remote)throw Error('Unexpected Git push URL.')
  const push=spawnSync(gitExe,['push','--set-upstream','origin','main'],{env:gitEnv,stdio:'inherit',windowsHide:true})
  if(push.status!==0)throw Error('Push failed. No branch was force-updated.')
  const sha=git(['rev-parse','HEAD'])
  if(git(['ls-remote','origin','refs/heads/main']).split(/\s/)[0]!==sha)throw Error('Could not verify the pushed commit.')
  console.log('GitHub verified: '+repo.html_url)
  if(repo.homepage!==homepage){
    repo=await api(path,{homepage},false,'PATCH')
    if(repo.homepage!==homepage)throw Error('GitHub did not confirm the repository website.')
  }
  console.log('GitHub About website verified: '+repo.homepage)
  return async ()=>{
    let site=await api(path+'/pages',undefined,true)
    if(!site)site=await api(path+'/pages',{source:{branch:'main',path:'/docs'}})
    if(site.source?.branch!=='main'||site.source?.path!=='/docs')throw Error('The existing Pages site uses another source.')
    console.log('GitHub Pages verified: '+await verify([pages]))
  }
}

function vercel(args){
  // The CLI handles its own credentials. Only fixed flags and validated deployment IDs are used.
  if(args.some(arg=>!/^[a-zA-Z0-9_/-]+$/.test(arg)))throw Error('Invalid Vercel argument.')
  const windows=process.platform==='win32'
  const result=spawnSync(windows?'vercel.cmd':'vercel',args,{
    shell:windows,encoding:'utf8',windowsHide:true,stdio:['inherit','pipe','inherit'],
    env:{...gitEnv,VERCEL_TELEMETRY_DISABLED:'1'}
  })
  if(result.status!==0)throw Error('Vercel CLI failed. Check that Vercel is installed and signed in.')
  const data=JSON.parse(result.stdout)
  return data.deployment||data.result||data
}

async function publishVercel(account){
  await checkNetwork('https://api.vercel.com')
  const profile=vercel(['api','/v2/user','--raw'])
  if((profile.user||profile).email?.toLowerCase()!==account)throw Error('The signed-in Vercel account does not match the local Git email.')
  if(existsSync('.vercel/project.json')){
    const project=JSON.parse(readFileSync('.vercel/project.json','utf8'))
    if(project.projectName!==name)throw Error('This folder is linked to another Vercel project.')
  }
  if(process.env.VERCEL_PROJECT_ID||process.env.VERCEL_ORG_ID)throw Error('Remove project or team overrides before deploying this checkout.')
  console.log('Deploying to Vercel production…')
  const deployed=vercel(['deploy','--prod','--yes','--json'])
  if(!deployed.url||deployed.readyState!=='READY')throw Error('Vercel did not report a ready deployment.')
  console.log('Vercel deployment: '+deployed.url)
  const urls=[]
  if(/^dpl_[a-zA-Z0-9]+$/.test(deployed.id)){
    const details=vercel(['api','/v13/deployments/'+deployed.id,'--raw'])
    for(const alias of details.alias||[]){
      if(/^[a-z0-9-]+\.vercel\.app$/i.test(alias))urls.push('https://'+alias+'/')
    }
  }
  urls.push(deployed.url)
  console.log('Vercel verified: '+await verify(urls))
}

async function main(){
  const branch=git(['branch','--show-current'])
  if(branch!=='main')throw Error('Expected branch main, found '+(branch||'a detached HEAD')+'.')
  const changes=git(['status','--porcelain'])
  if(changes)throw Error('Uncommitted changes in the project:\n'+changes)
  const account=git(['config','--get','user.email'],undefined,true).toLowerCase()
  if(!account)throw Error('Configure your Git account before publishing.')
  console.log('Target: '+repository)
  const report=(host,error)=>{console.error(host+' — '+error.message);process.exitCode=1}
  const enablePages=await publishGithub(account).catch(e=>report('GitHub',e))
  if(process.argv.includes('--github-only'))return
  await Promise.all([
    publishVercel(account).catch(e=>report('Vercel',e)),
    enablePages?.().catch(e=>report('GitHub Pages',e))
  ])
}
main().catch(error=>{console.error(error.message);process.exitCode=1})
