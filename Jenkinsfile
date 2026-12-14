
pipeline {
    agent any

    tools {
        nodejs 'NodeJS24'
    }

    options {
        timestamps()
        disableConcurrentBuilds()
    }

    environment {
        BACKEND_IMAGE = 'spice-garden-backend'
        FRONTEND_IMAGE = 'spice-garden-frontend'
    }

    stages {

        // ==========================================
        // JOB 1: CHECKOUT CODE
        // ==========================================

        stage('1. Checkout Code') {
            steps {
                checkout scm
            }
        }

        // ==========================================
        // JOB 2: INSTALL DEPENDENCIES
        // ==========================================

        stage('2. Install Dependencies') {
            steps {
                sh 'npm ci'
            }
        }

        // ==========================================
        // JOB 3: BACKEND BUILD AND TEST
        // ==========================================

        stage('3. Backend Build and Test') {
            steps {
                dir('backend') {
                    sh 'npm test'
                }
            }
        }

        // ==========================================
        // JOB 4: FRONTEND BUILD
        // ==========================================

        stage('4. Frontend Build') {
            steps {
                dir('frontend') {
                    sh 'npm run build'
                }
            }
        }

        // ==========================================
        // JOB 5: BACKEND FILESYSTEM SECURITY SCAN
        // ==========================================

        stage('5. Backend Filesystem Security Scan') {
            steps {
                sh '''
                    trivy fs --config "" \
                    --scanners vuln,secret \
                    --severity HIGH,CRITICAL \
                    --ignore-unfixed \
                    --exit-code 1 \
                    --skip-dirs node_modules \
                    --skip-dirs .git \
                    backend
                '''
            }
        }

        // ==========================================
        // JOB 6: FRONTEND FILESYSTEM SECURITY SCAN
        // ==========================================

        stage('6. Frontend Filesystem Security Scan') {
            steps {
                sh '''
                    trivy fs --config "" \
                    --scanners vuln,secret \
                    --severity HIGH,CRITICAL \
                    --ignore-unfixed \
                    --exit-code 1 \
                    --skip-dirs node_modules \
                    --skip-dirs .git \
                    --skip-dirs dist \
                    frontend
                '''
            }
        }

        // ==========================================
        // JOB 7: ROOT DEPENDENCY SECURITY SCAN
        // ==========================================

        stage('7. Root Dependency Security Scan') {
            steps {
                sh '''
                    trivy fs --config "" \
                    --scanners vuln \
                    --severity HIGH,CRITICAL \
                    --ignore-unfixed \
                    --exit-code 1 \
                    package-lock.json
                '''
            }
        }

        // ==========================================
        // JOB 8: BUILD DOCKER IMAGES
        // ==========================================

        stage('8. Build Docker Images') {
            steps {
                sh '''
                    docker build \
                    -f backend/Dockerfile \
                    -t ${BACKEND_IMAGE}:${BUILD_NUMBER} \
                    .

                    docker build \
                    -f frontend/Dockerfile \
                    -t ${FRONTEND_IMAGE}:${BUILD_NUMBER} \
                    .
                '''
            }
        }

        // ==========================================
        // JOB 9: DOCKER IMAGE SECURITY SCAN
        // ==========================================

        stage('9. Docker Image Security Scan') {
            steps {
                sh '''
                    trivy image --config "" \
                    --scanners vuln \
                    --severity HIGH,CRITICAL \
                    --ignore-unfixed \
                    --exit-code 1 \
                    ${BACKEND_IMAGE}:${BUILD_NUMBER}

                    trivy image --config "" \
                    --scanners vuln \
                    --severity HIGH,CRITICAL \
                    --ignore-unfixed \
                    --exit-code 1 \
                    ${FRONTEND_IMAGE}:${BUILD_NUMBER}
                '''
            }
        }

        // ==========================================
        // JOB 10: PUSH IMAGES TO DOCKER HUB
        // ==========================================

        stage('10. Push Images to Docker Hub') {
            steps {
                withCredentials([
                    usernamePassword(
                        credentialsId: 'dockerhub-credentials',
                        usernameVariable: 'DOCKERHUB_USER',
                        passwordVariable: 'DOCKERHUB_TOKEN'
                    )
                ]) {
                    sh '''
                        echo "$DOCKERHUB_TOKEN" | docker login \
                        --username "$DOCKERHUB_USER" \
                        --password-stdin

                        docker tag ${BACKEND_IMAGE}:${BUILD_NUMBER} \
                        "$DOCKERHUB_USER/${BACKEND_IMAGE}:${BUILD_NUMBER}"

                        docker tag ${BACKEND_IMAGE}:${BUILD_NUMBER} \
                        "$DOCKERHUB_USER/${BACKEND_IMAGE}:latest"

                        docker tag ${FRONTEND_IMAGE}:${BUILD_NUMBER} \
                        "$DOCKERHUB_USER/${FRONTEND_IMAGE}:${BUILD_NUMBER}"

                        docker tag ${FRONTEND_IMAGE}:${BUILD_NUMBER} \
                        "$DOCKERHUB_USER/${FRONTEND_IMAGE}:latest"

                        docker push "$DOCKERHUB_USER/${BACKEND_IMAGE}:${BUILD_NUMBER}"
                        docker push "$DOCKERHUB_USER/${BACKEND_IMAGE}:latest"

                        docker push "$DOCKERHUB_USER/${FRONTEND_IMAGE}:${BUILD_NUMBER}"
                        docker push "$DOCKERHUB_USER/${FRONTEND_IMAGE}:latest"
                    '''
                }
            }
        }
    }

    post {
        success {
            echo 'CI/CD Pipeline completed successfully!'
        }

        failure {
            echo 'CI/CD Pipeline failed. Check Jenkins console output.'
        }

        always {
            sh 'docker logout || true'
        }
    }
}
